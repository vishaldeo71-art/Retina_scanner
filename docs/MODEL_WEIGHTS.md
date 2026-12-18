# Connecting Trained Model Weights

## Track A: EfficientNet-B0 (`retinascan_efficientnet_b0.pth`)

1. Train or export your checkpoint using `ml/training/train.py` or `ml/notebooks/RetinaScan_Colab_Training.ipynb`.
2. Ensure the saved checkpoint dictionary contains:
   - `model_state_dict`
   - `class_names` (ordered list of RFMiD labels)
   - `thresholds` (optional dict of per-class decision thresholds)
   - `dropout` (float, default `0.3`)
   - `version` (string)
3. Place the file at:
   `ml/checkpoints/retinascan_efficientnet_b0.pth`
4. Restart the FastAPI backend (`uvicorn app.main:app`). On startup, `ModelRegistry.load_startup_model()` loads the checkpoint once and enables Real Inference Mode + Grad-CAM.

## Track B: Foundation Model Adapters (`RETFound` / `DINOv3`)

- **RETFound**: Obtain the official `RETFound_cfp_weights.pth` checkpoint in accordance with the RETFound repository license and configure `ml/models/foundation_adapters.py` (`RETFoundAdapter`).
- **DINOv3**: Verify the `timm` / Meta DINOv3 model card and license before enabling `DINOv3Adapter`.

## Evaluation Results (`ml/evaluation/results.json`)

Run `python -m ml.evaluation.evaluate --checkpoint ml/checkpoints/retinascan_efficientnet_b0.pth --data-root <RFMiD_ROOT> --split test` to generate `ml/evaluation/results.json`. The Model Performance page will automatically load these metrics.
