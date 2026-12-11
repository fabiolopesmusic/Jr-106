/* SPDX-License-Identifier: GPL-3.0-only
 * Copyright (C) 2026 Fabio Lopes Music (FLM Firmware Lab)
 * Derived from Ultramaster KR-106 (GPL-3.0), Copyright (C) Karl LaRocca, David Mansfield
 * Jr-106: the Juno-106 chorus (two MN3009 BBDs), fixed point. The KR-106's constants (measured on hardware):
 *   centre delay 3.30 ms; I: triangle 0.514 Hz, +-2.13 ms; II: triangle 0.842 Hz, +-1.71 ms;
 *   I+II: sine 7.85 Hz, +-0.236 ms. Two lines with their LFOs in opposition: left = dry + line 0,
 *   right = dry + line 1 (dry 0.863 : wet 1.257, normalised). The wet goes through a 2-pole low-pass at
 *   ~9.6 kHz (the BBD's filter). Mono in (the sum of the voices), stereo out. */
#define JCH_LEN 512u                                  /* > 5.43 ms at 44.1 kHz (240 samples) */
typedef struct {
    int32_t buf[JCH_LEN];                             /* (32 bits: six loud voices summed never clip the line) */
    uint32_t w, ph;
    int32_t lp[2][2];
    int32_t l[CTL], r[CTL];                           /* the block's output (fx.c mix_part) */
} juno_chorus_t;

/* mode: 0 off, 1 I, 2 II, 3 I+II */
static void juno_chorus(juno_chorus_t *c, uint32_t mode, const int32_t *in, int32_t *l, int32_t *r, uint32_t n)
{
    /* the LFO's increment (2^32 / FS x Hz) and the depth in samples, Q8 */
    static const uint32_t INC[4] = {0, 50059u, 82002u, 764528u};
    static const int32_t DEPTH[4] = {0, 24037, 19297, 2663};   /* ms x 44.1 x 256 */
    const int32_t center = 37255;                     /* 3.30 ms, Q8 */
    uint32_t i;
    if (!mode) {
        for (i = 0; i < n; i++)
            l[i] = r[i] = in[i];
        return;
    }
    for (i = 0; i < n; i++) {
        int32_t lfo, tap;
        int32_t x = in[i];
        c->buf[c->w & (JCH_LEN - 1u)] = x >> 1;
        c->ph += INC[mode];
        if (mode == 3u)
            lfo = osc_sine(c->ph);                     /* -32767 .. 32767 */
        else
            lfo = osc_tri(c->ph);
        for (tap = 0; tap < 2; tap++) {
            int32_t d = center + ((tap ? -lfo : lfo) * DEPTH[mode] >> 15);   /* Q8 samples */
            uint32_t di = (uint32_t)d >> 8;
            int32_t f = d & 255;
            int32_t a = c->buf[(c->w - di) & (JCH_LEN - 1u)];
            int32_t b = c->buf[(c->w - di - 1u) & (JCH_LEN - 1u)];
            int32_t wet = (a + (((b - a) * f) >> 8)) << 1;
            c->lp[tap][0] += ((wet - c->lp[tap][0]) >> 5) * 24445 >> 10;   /* ~9.6 kHz (>> 5 first: six loud voices fit) */
            c->lp[tap][1] += ((c->lp[tap][0] - c->lp[tap][1]) >> 5) * 24445 >> 10;
            wet = c->lp[tap][1];
            wet = ((x >> 5) * 14140 + (wet >> 5) * 20594) >> 10;              /* 0.43 dry + 0.63 wet (>> 5 first: fits) */
            if (tap)
                r[i] = wet;
            else
                l[i] = wet;
        }
        c->w++;
    }
}
