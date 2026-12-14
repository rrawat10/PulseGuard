# Signal processing

`_shared/dsp.ts` implements a causal Pan–Tompkins-inspired detector, not canonical Pan–Tompkins. At the configured sample rate, cascaded second-order Butterworth 5 Hz highpass / 18 Hz lowpass filters feed derivative squaring and 120 ms moving integration. Adaptive noise/signal levels establish thresholds. A 250 ms refractory interval prevents immediate repeated detection; raw absolute amplitude localizes either QRS polarity within the preceding integration interval. RR durations from 0.25 to 3 seconds support median-RR BPM without a normal-range clamp. Fewer than two valid intervals yields unavailable BPM.

This deliberately modest implementation has no missed-beat searchback or explicit T-wave discrimination. The RBJ biquads use Q=1/√2 for each second-order section. It must be independently benchmarked before reliability claims. Causal filter phase delay varies by frequency; raw localization compensates approximately, not exactly. Streaming retains 12 seconds of context and withholds peaks for 250 ms, deduplicating absolute sample indices. Discontinuity resets context; callers must expose the gap.

Quality is categorical, not a calibrated percentage: missing samples, lead-off, missing calibration, flatline, ADC rail clipping and insufficient beats block validity. First-difference RMS/range >0.2 flags excessive noise; maximum one-second mean excursion/range >0.4 flags baseline drift. These heuristic thresholds need further validation, especially for ectopy. Values retain original units; filtered values are for measurement/display only. Neither these filters nor normalization run on ML input.

Synthetic checks exercise 40/75/150 BPM, both polarities, streaming deduplication and basic quality rejection. Dataset examples lack expert beat annotations. Independent benchmark protocol, declared before evaluation: MIT-BIH native 360 Hz; one-to-one nearest annotation matching within ±150 ms; TP/FP/FN, sensitivity, PPV,F1, BPM MAE and mean absolute peak localization error. Keep tuning records separate. Actual independent benchmark results are reported below. Synthetic performance is not clinical validation.

## Independent benchmark actually executed

Full MIT-BIH records103 and105, channel0, native360Hz, expert ATR beat annotations (rhythm/comment markers excluded), ±150ms nearest unmatched one-to-one assignment. Records100/101 were designated tuning exclusions but not used to tune. No evaluation-driven parameter changes were made. Results in DSP_BENCHMARK.json. Inspired detector103: TP2079 FP0 FN5, sensitivity.99760 PPV1 F1.99880 localization MAE2.035ms median-RR BPM error0. Record105: TP2560 FP113 FN12 sensitivity.99533 PPV.95773 F1.97617 localization MAE4.320ms BPM error.339. Simple comparator (absolute centered peaks,20% global amplitude threshold,250ms refractory) F1=.99143/.96309. The comparator is deliberately basic; this does not establish superiority over established QRS libraries. Whole-record initialization and whole-record median BPM differ from real-time operation. Two records are insufficient for general performance claims. No missed-beat searchback or T-wave stage was added after examining these results to avoid evaluation-set tuning.

All five PTB-XL files were processed:00038=72.99BPM,00160=53.86,00180=92.88,03785=65.36;00947 withheld due to baseline-drift gate. These are experimental estimates without beat ground truth, not accuracy results. Reproduce using `deno run --allow-read scripts/benchmark-samples.ts`. MITBIH reproduction: install Python wfdb,numpy,scipy, then `python scripts/benchmark-dsp.py`; requires Deno via npx and public network. Data attribution: Moody GB, Mark RG, MIT-BIH Arrhythmia Database v1.0.0, PhysioNet, DOI10.13026/C2F305, ODC Attribution license. Raw downloaded records are scratch files, not redistributed.

## Filter response and latency

At500Hz the cascaded second-order sections have the following analytic magnitude response (unity-scaled RBJ coefficients; not measured analog-board response):

| Frequency Hz | Gain dB |
|---|---|
| 0.5 | -40.01 |
| 1 | -27.97 |
| 5 | -3.04 |
| 10 | -0.65 |
| 18 | -3.04 |
| 40 | -14.33 |
| 50 | -18.32 |
| 100 | -32.24 |

Each section uses Q=1/√2; combined response is not a flat diagnostic ECG passband. At low/high extremes the cascaded asymptotic slopes are ±40dB/decade. Sections initialize at zero for each window; startup transients and adaptive-threshold initialization affect the first beats. No fixed delay exactly compensates this frequency-dependent phase response. The120ms integration/lookback and250ms streaming withholding are explicit latency, while backend measurement publication needs an initial10s context and then a2s stride. The raw waveform branch remains available for morphology; filtered display is labeled QRS-specific. A separate50Hz notch is intentionally omitted because this branch already attenuates50Hz and no hardware interference measurements justified another stage. Verify analog anti-aliasing and mains pickup on the actual module before selecting additional filtering.
