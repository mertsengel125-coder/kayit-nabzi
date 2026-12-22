# Is a p95 spike enough to raise an alert?

A single slow request can become the p95 of a small registration batch. I tested whether a model using the last 30 seconds could keep detecting sustained incidents while reducing false alarms. On the held-out schedule it did. When I changed the shape of slowdowns, the model detected more incidents but also raised more false alarms. This is a local experiment with few positive events.

## Protocol

[Collection](collect.mjs) times real loopback HTTP requests through body completion. A seeded generator sets delay, fault rate, batch size and incident boundaries. A run has 19 batches, each with 7–10 concurrent requests. A batch represents five logical seconds. The experiment is accelerated, so reported detection delays are in logical time. The live dashboard separately measures wall-clock traffic every 600 ms per operation. Neither source measures actual student traffic.

- [Main measurements](measurements.json) include 6,399 requests. Each row in a batch is a pair of elapsed milliseconds and HTTP status. Each of the normal, one-request spike, sustained slowdown and error-surge scenarios has ten runs. Only an injected sustained slowdown is positive. A surge in HTTP failures deserves its own alert and remains visible in the panels.
- [Run ledger](labels.csv) lists the zero-based start and exclusive end of each positive event. Empty fields indicate no event. The schedule supplies labels independently of latency. Runs 0–5 per scenario train the classifier, 6–7 choose parameters and 8–9 test them. Entire runs stay together because consecutive feature windows overlap. This gives 24, 8 and 8 runs respectively.
- [Feature extraction and prediction](../plugins/sengel-kayit-panel/src/classifier.ts) use the latest six complete, consecutive five-second intervals with at least three samples each. The seven inputs are the current median, mean of the last three medians, current p95, p95 change per interval over five steps, population standard deviation of p95, mean error fraction and mean request count. No run ID, scenario, label or future observation enters the distance. The first five intervals warm up the model.
- [Evaluation](evaluate.mjs) scales Euclidean differences by training standard deviations. Training means cancel in pairwise differences. The model stores 336 labeled examples. Validation compares k in {3, 5, 7, 9, 11} and independently compares p95 cutoffs from 180 through 420 ms by 30. I ranked the candidates by balanced accuracy (mean of sensitivity and specificity, rounded to three decimals), then fewer false episodes, then smaller parameter. The selected k is 3 and the baseline is p95 > 360 ms. The interactive dashboard's default 300 ms line is adjustable and separate from this benchmark.
- The [stress set](stress.json) adds eight brief whole-batch spikes and eight gradual slowdowns. Its results do not select any parameter. Both methods see exactly the same observation times.

## Results

| Set and rule | Events found | Missed | False episodes | Median time to first detection | TP / FP / FN / TN by window | Balanced accuracy |
|---|---:|---:|---:|---:|---:|---:|
| Test · p95 > 360 ms | 2/2 | 0 | 2 | 5 s | 11 / 2 / 0 / 99 | 0.990 |
| Test · 3-NN | 2/2 | 0 | 0 | 5 s | 11 / 0 / 0 / 101 | 1.000 |
| Stress · p95 > 360 ms | 0/8 | 8 | 4 | No detection | 0 / 4 / 46 / 174 | 0.489 |
| Stress · 3-NN | 8/8 | 0 | 7 | 22.5 s | 16 / 7 / 30 / 171 | 0.654 |

An event counts once if any positive interval is flagged during the event. Detection delay starts at onset and ends at the close of the first correctly flagged interval. Consecutive false-positive windows count as one false episode within each run. Median delays include only detected events. Detecting all eight gradual events still left 30 positive intervals undetected. [All predictions, parameter grids and mistakes](results.json) include an actual and predicted bit string per run, starting with batch 5.

## Two cases and a design decision

In test window `1-8-7`, p95 reached 482.1 ms while the median stayed at 155.2 ms. A single late reply triggered the fixed rule. The model correctly stayed quiet. In stress window `4-0-8` the entire batch slowed briefly. The median reached 294.7 ms and p95 reached 313.6 ms. The model raised a false alarm. At that instant the next batch was unknown. This is the risk of responding early.

The first design exposed p95 and median together. The small batch size made a p95-only alarm sensitive to one outlier, which motivated the comparison. A nearest-neighbor classifier lets the user check the closest labeled example and the vote count directly in the browser. Votes describe agreement among neighbors and have no calibrated probability interpretation. Inspect a completed interval in detailed mode to replay a decision. Pauses, gaps and incompatible time steps suppress inference.

The initial test was unusually easy, so the second experiment changed both duration and intensity while keeping the fitted model fixed. The stress results support using this as an aid for inspection. They do not justify automatic intervention. The schedule is synthetic, runs share a host and the 112 test windows contain only two events. A follow-up would train with whole-batch negatives and evaluate a two-window confirmation rule on new untouched runs, measuring the additional delay.

## Reproduction

From the root with Node 24 run `npm run research`, then `npm test`. These regenerate the ledger, [versioned model](../plugins/sengel-kayit-panel/src/knn-model.json) and results from the saved observations. Rebuild the panel after changing the model. To repeat collection, use a separate copy and run `node research/collect.mjs`, `node research/collect.mjs --stress`, then `npm run research`. Fresh timings vary with host load and overwrite the measured inputs in that copy.
