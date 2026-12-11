/* SPDX-License-Identifier: GPL-3.0-only
 * Copyright (C) 2026 Fabio Lopes Music (FLM Firmware Lab)
 * Derived from Ultramaster KR-106 (GPL-3.0), Copyright (C) Karl LaRocca, David Mansfield
 * Jr-106: the JUNO engine for Felucca (SMK-37 Pro / FM-1). Fixed point, no float.
 * A Roland Juno-106 voice, with the constants of Ultramaster's KR-106 (GPL-3.0, measured on hardware):
 *   DCO      saw and pulse (PWM) from one oscillator, band-limited (polyBLEP); a square sub-oscillator an octave
 *            below; white noise. The mix as the 106's (KR-106): PULSE +3.4 dB over SAW, SUB and NOISE by their
 *            measured slider curves (JUNO_SUBG, JUNO_NZG)
 *   VCF      the KR-106's model of the 106's filter (KR106VCF_OPTIMIZED.h): a 4-pole TPT cascade (the IR3109) with its
 *            feedback solved with no delay; the input and the cascade's output share the BA662's differential pair
 *            (its tanh, weakly driven through the 100K:1.5K divider: it bounds the self-oscillation and leaves the
 *            passband clean), so the resonance lifts the input as on the hardware; the 106's resonance curve
 *            (ResK_J106; the Juno-60's ResK_J6 for the C/D patches), the KR-106's peak-pull compensation of the
 *            cutoff, k faded near Nyquist. The four stages linear (the hardware's per-stage OTA tanh is barely
 *            driven at a patch's levels, and it would cost four divisions a sample a voice here)
 *   HPF      the 106's 4 positions: 0 bass boost (a shelf: pole 59 Hz, zero 170 Hz), 1 flat, 2 236 Hz, 3 754 Hz
 *            (first order)
 *   CUT      the 106's VCF FREQ slider (0..127) through its measured DAC curve (JUNO_CUT)
 *   KYBD     key tracking of the cutoff (the 106 firmware's arithmetic, by the key: RANGE does not move it)
 *   ENV, LFO and KYBD are added to CUT in slider steps before the DAC curve, as the 106 does (voice.c makes
 *            m->cutoff so on a JUNO track)
 *   VCA      the ADSR through the 106's VCA curve (the Juno-60's for the C/D patches), or GATE
 * ADSR, LFO (triangle, its DELAY as FADE) and glide: Felucca's own (vmod_t).
 * The chorus I / II / I+II lives in fx.c (juno_chorus.c): a stereo effect on the sum of the voices. On a JUNO track
 * CHO is an OFF / I / II / I+II selector (JUNO_CHO).
 * Voice state: s[0] s[1] s[4] s[5] the 4 integrators, s[6] the HPF (s[3] its remainder), s[2] the noise (note_on),
 * ph[1] the sub, ph[2] the FREQ slider's glide, s[7] the level the release started from (juno_amp, the Juno-60's). */
#include "juno_tables.h"
#ifdef JUNO_TEST_K
static int32_t juno_test_k = -1;                     /* tests: a fixed k (Q12) */
#endif

static const char *const N_JUNO_WAVE[] = {"SAW", "PLS", "S+P", "OFF"};
static const char *const N_JUNO_HPF[] = {"0", "1", "2", "3"};
/* CHO (the chorus send) of a JUNO track: the 106's chorus buttons (params.c track_desc, fx.c mix_part) */
static const char *const N_JUNO_CHO[] = {"OFF", "I", "II", "I+II"};
static const param_desc_t JUNO_CHO = {"CHO", F_ENUM, 0, 3, 0, N_JUNO_CHO, 0};

#define JUNO_CGL 64                                   /* the FREQ glide: q8 a block (32 samples) */

static void juno_note_on(track_t *t, voice_t *v)
{
    v->ph[1] = v->ph[0] >> 1;                         /* sub: half the DCO's phase (a flip-flop) */
    v->ph[2] = (uint32_t)(clamp(t->p[P_E4], 0, 127) << 8);   /* the FREQ glide starts at the slider */
    /* the filter keeps its states, as the hardware's (and the KR-106's) runs between notes: a self-oscillating patch
     * sounds at once, at its level, instead of growing out of the noise (slow at a low cutoff). A voice that never
     * sounded, self-oscillating: a nudge to start from */
    if (!(v->s[0] | v->s[1] | v->s[4] | v->s[5]) &&
        (t->p[P_ED_FX] ? JUNO_K60 : JUNO_K106)[clamp(t->p[P_E5], 0, 127)] > 16384)
        v->s[5] = 13107;                              /* 0.05 (Q18) */
    if (!v->s[2])
        v->s[2] = 0x2468ACE + (int32_t)v->age;        /* noise */
}

/* n / d in Q24 (n < d < 2^24) by 32-bit long division, 8 bits a step: the firmware has no 64-bit division */
static inline int64_t juno_div24(uint32_t n, uint32_t d)
{
    uint32_t q = (n << 8) / d, rm = (n << 8) % d;
    q = q << 8 | (rm << 8) / d;
    rm = (rm << 8) % d;
    return (int64_t)(q << 8 | (rm << 8) / d);
}

/* one TPT one-pole stage (linear, as the IR3109's OTA stage at the levels a patch reaches): y = s + g1 (x - s),
 * s = 2y - s; g1 Q24 (64-bit products: the cutoff keeps its precision down to 20 Hz). Rounded with dither: at a low
 * cutoff a fixed rounding swallowed small signals and the self-oscillation never started; with dither the mean is
 * exact */
#define JSTAGE(x, st, y, d) do { int32_t vv_ = (int32_t)(((int64_t)((x) - (st)) * g1 + (int64_t)(d)) >> 24); \
                                 (y) = vv_ + (st); (st) = (y) + vv_; } while (0)

/* the filter's levels: the KR-106's units (an oscillator's saw peaks at 0.6) in Q18 (the states' resolution: at a
 * low cutoff a one-pole's rounding noise grows as 1 / sqrt(g); Q15 left the passband ~50 dB over it) */
#define JKR_IN 4915                 /* our oscillator units (a saw's peak 32768) to the KR's, x 0.6, Q13 (>> 10: Q18) */
#define JKR_DIRECT 4653             /* the direct input path (the 10K into the filter's input node): 0.142, Q15 */
#define JKR_RATIO 2130              /* the input at the BA662's +IN relative to the feedback: 0.065, Q15 */
#define JKR_OUT 12015               /* the output: the KR's makeup (8.59) x 0.3415 (the passband at our level: a
                                     * voice at RES 0 as before, our units / 4), Q12 */

static void juno_render(track_t *t, voice_t *v, int32_t *out, uint32_t n, const vmod_t *m)
{
    const int16_t *p = t->p;
    uint32_t wave = (uint32_t)p[P_E0], i, hpf = (uint32_t)p[P_E6];
    int32_t sub = JUNO_SUBG[clamp(p[P_E2], 0, 127)] >> 2, nz = JUNO_NZG[clamp(p[P_E3], 0, 127)] >> 2;   /* (>> 2: no overflow) */
    int32_t res = clamp(p[P_E5], 0, 127);
    int j60 = t->p[P_ED_FX] != 0;                      /* a Juno-60 patch (C/D, juno_patch_x): its resonance curve */
    /* the cutoff as the 106 makes it: all of it added in slider steps (q8; the firmware's DAC), then the DAC curve.
     * m->cutoff (voice.c, on a JUNO track): ENV adds up to 2 x P_ED_FLT steps, the LFO up to P_LD_FLT / 2; KYBD:
     * 0.74 step a semitone at 127 (the 106 firmware: note x 3/8, x KYBD x 2 / 256), by the key: RANGE (P_TRANS)
     * does not move the filter (as on the KR-106) */
    int32_t cb = (int32_t)v->ph[2], cs;
    /* the FREQ slider glides (JUNO_CGL q8 a block, ~0.35 step a ms): the knob's steps become a sweep (ph[2]: where
     * this voice's slider is, note_on puts it at the slider) */
    cb += clamp((clamp(p[P_E4], 0, 127) << 8) - cb, -JUNO_CGL, JUNO_CGL);
    v->ph[2] = (uint32_t)cb;
    cs = clamp(cb + m->cutoff + ((p[P_E7] * (v->pitch16 - p[P_TRANS] * 16 - 60 * 16) * 3) >> 5), 0, (127 << 8) - 1);
    int32_t cut = JUNO_CUT[cs >> 8] + (((JUNO_CUT[(cs >> 8) + 1] - JUNO_CUT[cs >> 8]) * (cs & 255)) >> 8);
    int32_t k, kfb, ikfb, ha, nl;
    int64_t gq, g1, g2, G, inv;
    uint32_t ci;
    /* PWM: MAN = the slider (E1, and the Juno-60's ENV through P_ED_SHP); LFO (P_LD_SHP): from 50 % up to the slider,
     * one way only, as the 106 (P_LD_SHP = half the slider; E1 plays no part) */
    int32_t pwq = p[P_LD_SHP] ? clamp(((m->shape - (64 << 8)) >> 1) + (p[P_LD_SHP] << 7), 0, 127 << 8)
                              : clamp((p[P_E1] << 8) + m->shape - (64 << 8), 0, 127 << 8);
    uint32_t pw = 0x80000000u + (uint32_t)pwq * 59440u;      /* 50 % .. 95 % */
    uint32_t ph0 = v->ph[0], ph1 = v->ph[1], inc = m->inc, inc2 = m->inc >> 1;
    int32_t s0 = v->s[0], s1 = v->s[1], s2 = v->s[4], s3 = v->s[5], hl = v->s[6], he = v->s[3], nst = v->s[2];
    int on_saw = wave == 0u || wave == 2u, on_pls = wave == 1u || wave == 2u;

    /* the block's coefficients, as the KR-106's UpdateCoeffs: g = tan(pi fc / FS) x the peak-pull compensation */
    cut = clamp(cut, -20480, (127 << 8) - 1);
    ci = (uint32_t)(cut + 20480) >> 8;                 /* JUNO_GQ20: tan(pi fc / FS), Q20 */
    gq = JUNO_GQ20[ci] + ((((int64_t)JUNO_GQ20[ci + 1] - JUNO_GQ20[ci]) * ((cut + 20480) & 255)) >> 8);
#ifdef JUNO_TEST_K
    k = juno_test_k >= 0 ? juno_test_k : (j60 ? JUNO_K60 : JUNO_K106)[res];
#else
    k = (j60 ? JUNO_K60 : JUNO_K106)[res];             /* Q12, 0 .. 4.4 (J106) / 4.9 (J60) */
#endif
    /* at 1x (no decimator after the filter) a resonant peak close to Nyquist folds: k fades to 0 between fc 0.35 FS
     * (g = tan(0.35 pi) = 1.963) and 0.45 FS (6.314), as the KR-106 at 1x */
    if (gq > 2058000)
        k = gq >= 6620000 ? 0 : k * (int32_t)((6620000 - gq) >> 8) / 17820;   /* (32-bit: 20000 x 17820 fits) */
    gq = (gq * (j60 ? JUNO_PULL60 : JUNO_PULL106)[res]) >> 12;
    if (gq > (10 << 20))
        gq = 10 << 20;
    g1 = juno_div24((uint32_t)gq, (uint32_t)((1 << 20) + gq));   /* g / (1 + g), Q24 */
    g2 = (g1 * g1) >> 24;
    G = (g2 * g2) >> 24;                               /* g1^4 */
    inv = 0xFFFFFFFFu / (uint32_t)(65536 + ((k * G) >> 20));   /* 1 / (1 + k G), Q16 (k G: Q24 -> Q16) */
    /* the BA662's feedback: weakly driven through the 100K:1.5K divider; kFbScale = 4.2 x clamp(k - 2.5, 0.3, 1) */
    kfb = (clamp(k - 10240, 1229, 4096) * 17203) >> 12;   /* Q12 */
    ikfb = (int32_t)((1u << 24) / (uint32_t)kfb);      /* 1 / kFbScale, Q12 */
    ha = hpf == 2u ? 1085 : hpf == 3u ? 3337 : hpf == 0u ? 275 : 0;   /* HPF / shelf, Q15 */
    {   /* the filter's own noise (the OTAs' bias currents, as the KR-106): 0.01 when the filter is quiet, so a patch with
         * no oscillator and the resonance up starts to sing on its own; it fades as the signal grows (energy: the
         * states and, when an oscillator plays, its level), Q18 */
        int64_t e = (int64_t)(s0 < 0 ? -s0 : s0) + (s1 < 0 ? -s1 : s1) + (s2 < 0 ? -s2 : s2) + (s3 < 0 ? -s3 : s3) +
                    (on_saw || on_pls || sub || nz ? 157286 : 0);
        nl = (int32_t)(687080u / (262u + (uint32_t)(e > 0x3FFFFFFF ? 0x3FFFFFFF : e)));   /* 0.01 x 262 / (262 + e) */
    }

    for (i = 0; i < n; i++) {
        int32_t x = 0, S, d, o, u, y0, y1, y2, y3, y;
        uint32_t dth;
        if (on_saw)
            x += osc_saw(ph0, inc);
        if (on_pls)
            x += (osc_pulse(ph0, inc, pw) * 53084) >> 15;  /* +3.4 dB over the saw, as the 106 */
        if (sub)
            x += (osc_pulse(ph1, inc2, 0x80000000u) * sub) >> 13;
        {
            uint32_t r = noise32(&nst);
            dth = r;
            if (nz)
                x += (((int32_t)(r >> 17) - 16384) * nz) >> 13;
        }
        ph0 += inc;
        ph1 += inc2;
        x = (clamp(x, -400000, 400000) * JKR_IN) >> 10;   /* the KR's units, Q18 */
        x += (((int32_t)(dth >> 16) - 32768) * nl) >> 15;   /* the filter's noise (nl) */
        /* the cascade's output with no input (the zero-delay predictor), with the last stage's (1 - g1) */
        S = s3 + (int32_t)((g1 * (s2 + (int32_t)((g1 * (s1 + (int32_t)((g1 * s0) >> 24))) >> 24))) >> 24);
        S = (int32_t)(((int64_t)S * ((1 << 24) - g1)) >> 24);
        /* the BA662: the input (at +IN) and the filter's output (at -IN) share the differential pair, its tanh */
        d = clamp((((x >> 3) * JKR_RATIO) >> 12) - S, -960000, 960000);
        o = (softclip(((d >> 3) * kfb) >> 12) * ikfb) >> 9;   /* (the tanh in Q15, its output back in Q18) */
        /* the filter's input node: the direct path plus the resonance's OTA current, solved with no delay */
        u = (int32_t)(((int64_t)((((x >> 3) * JKR_DIRECT) >> 12) + ((k * (o >> 3)) >> 9)) * inv) >> 16);
        JSTAGE(u, s0, y0, dth & 0xFFFFFFu);
        JSTAGE(y0, s1, y1, (dth >> 2) & 0xFFFFFFu);
        JSTAGE(y1, s2, y2, (dth >> 4) & 0xFFFFFFu);
        JSTAGE(y2, s3, y3, (dth >> 8) & 0xFFFFFFu);
        y = ((y3 >> 3) * (JKR_OUT >> 2)) >> 10;        /* Q18 to our units (>> 3, >> 2 first: fits) */
        if (ha) {                                      /* the 106's HPF */
            int32_t e = (y - hl) * ha + he;            /* (the step's remainder kept: a rounded one-pole this slow
                                                        * stopped moving under |y - hl| < 119, a dead zone: grit on
                                                        * quiet notes, an offset after them) */
            hl += e >> 15;
            he = e & 32767;
            y = hpf ? y - hl : y + ((hl * 1925) >> 10);   /* 0: + 1.88 x the bass (+9 dB) */
        }
        y = clamp(y, -65535, 65535);
        out[i] += voice_amp(y, m, i) << 1;
    }
    v->ph[0] = ph0;
    v->ph[1] = ph1;
    v->s[0] = s0;
    v->s[1] = s1;
    v->s[4] = s2;
    v->s[5] = s3;
    v->s[6] = hl;
    v->s[3] = he;
    v->s[2] = nst;
}
#undef JSTAGE

/* VCA (P_FTYPE on a JUNO track: 0 ENV, 1 GATE; jr106.c, the ENV/GATE pad): in GATE the level follows the key, the
 * VCF keeps the ADSR (as the 106) */
static int32_t juno_amp(track_t *t, voice_t *v, int32_t adsr)
{
    const int16_t *tb;
    int32_t i, f;
    int j60 = t->p[P_ED_FX] != 0;                      /* a Juno-60 patch (C/D): its release and VCA */
    if (t->p[P_FTYPE])
        return v->gate ? 32767 : 0;
    /* the Juno-60's release (the C/D patches): its IR3R01 discharges toward -0.1, below zero (the KR-106), so a tail
     * ends in a finite time, sooner from a lower sustain. Felucca's release falls toward 0 from E0 (the level at the
     * key's release, kept in s[7]): env = adsr (1 + 0.1 / E0) - 0.1 is the same curve */
    if (j60 && v->stage == 1u) {                       /* the attack: the RC's curve (JUNO_ATK60) */
        i = clamp(adsr, 0, 32767) >> 10;
        f = adsr & 1023;
        adsr = i >= 32 ? 32767 : JUNO_ATK60[i] + (((JUNO_ATK60[i + 1] - JUNO_ATK60[i]) * f) >> 10);
    }
    if (j60) {
        if (v->stage != 3u)
            v->s[7] = 0;
        else {
            if (!v->s[7])
                v->s[7] = adsr > 0 ? adsr : 1;
            adsr += clamp(adsr, 0, 32767) * 3277 / v->s[7] - 3277;   /* (32-bit: fits) */
        }
    }
    /* ENV: the ADSR through the VCA's curve (the 106's, or the 60's for the C/D patches): tails fall as the Juno's */
    tb = j60 ? JUNO_VCA60 : JUNO_VCA106;
    adsr = clamp(adsr, 0, 32767);
    i = adsr >> 8;
    f = adsr & 255;
    return tb[i] + (((tb[i + 1] - tb[i]) * f) >> 8);
}

/* the patches: 256, A/B the Juno-106's factory set, C/D the Juno-60's (juno_patches.h, made by gen_patches.cpp from
 * the KR-106's presets). preset_t holds what Felucca already loads (ui.c apply_preset_to); juno_x_t the rest, set by
 * juno_patch_x at the end of the load */
typedef struct {
    uint8_t lrate, lfade, ldpit, ldflt, ldshp, edshp, level;
    int8_t trans;
    uint8_t vca;
} juno_x_t;
#include "juno_patches.h"

static void juno_patch_x(track_t *t, uint32_t pi)
{
    const juno_x_t *x = &JUNO_X[pi % 256u];
    t->p[P_LRATE] = x->lrate;
    t->p[P_LFADE] = x->lfade;
    t->p[P_LWAVE] = 1;                                  /* the Juno's LFO: a triangle */
    t->p[P_LD_PIT] = x->ldpit;
    t->p[P_LD_FLT] = x->ldflt;
    t->p[P_LD_SHP] = x->ldshp;
    t->p[P_ED_SHP] = x->edshp;
    t->p[P_ED_PIT] = 0;
    t->p[P_LD_AMP] = 0;
    t->p[P_LEVEL] = x->level;
    t->p[P_TRANS] = x->trans;
    t->p[P_FTYPE] = x->vca;
    t->p[P_GLIDE] = 0;
    t->p[P_VOICE] = V_POLY;
    t->p[P_ED_FX] = pi % 256u >= 128u;                  /* the model (P_ED_FX, unused by Felucca: kept by a U slot):
                                                         * 1 the Juno-60 (its resonance, VCA and release curves) */
}

static const engine_t ENG_JUNO = {
    .name = "JUNO",
    .page_title = {"DCO", "VCF"},
    .edit = {
        {"WAVE", F_ENUM, 0, 3, 0, N_JUNO_WAVE, 0},
        {"PWM", F_PCT, 0, 127, 0, 0, 0},
        {"SUB", F_PCT, 0, 127, 0, 0, 0},
        {"NOIS", F_PCT, 0, 127, 0, 0, 0},
        {"CUT", F_CUTOFF, 0, 127, 80, 0, 0},
        {"RES", F_PCT, 0, 127, 0, 0, 0},
        {"HPF", F_ENUM, 0, 3, 1, N_JUNO_HPF, 0},
        {"KYBD", F_PCT, 0, 127, 64, 0, 0},
    },
    .presets = JUNO_PRESETS,
    .npresets = 256,
    .note_on = juno_note_on,
    .render = juno_render,
    .amp = juno_amp,
    .knob = {P_E4, P_E5, P_ATK, P_REL},
    .poly = 6,                   /* six voices, as the Juno-106 */
    .keep = 0x73,                /* the integrators and the HPF (s[3], its remainder, restarts at 0: under a step) */
};
