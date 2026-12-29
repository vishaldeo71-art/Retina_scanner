# RETFound-DINOv3 paired experiment

This is a research comparison with ODIR for the six paired-eye outputs. APTOS remains the single-image grader. The experiment is off by default. The code does not download model weights or train from site uploads.

## Local preparation

Use a separate Python 3.11+ environment with the backend requirements, PyTorch 2.6 or later, compatible torchvision, scikit-learn 1.6 or later, and the [Meta DINOv3 package](https://github.com/facebookresearch/dinov3/tree/6876159a11b4df116f30f667f8c9888617df0751) on PYTHONPATH. Keep these optional dependencies off the default Render instance. The CPU loader needs space for the model, the 1.4 GB checkpoint and inference buffers.

Review the [model terms and access request](https://huggingface.co/YukunZhou/retfound_dinov3) and Meta's terms. The model card specifies CC BY-NC 4.0. Use an authorized copy of retfound_dinov3.pth in backend/.weights. The adapter verifies the publisher's SHA-256 before loading tensors. Neither the foundation checkpoint nor the trained probe belongs in Git.

## Evaluation protocol

Supply a private CSV outside the repository with this header.

```csv
subject_id,split,left,right,DR,G,C,AMD,H,M
```

Each row represents a unique pseudonymous participant, split (train, validation or test), two de-identified photo paths relative to the CSV and binary labels for diabetic retinopathy, glaucoma, cataract, age-related macular degeneration, hypertensive retinopathy and pathological myopia. Use adjudicated pair-level labels. Do not map general diabetes, hypertension or myopia diagnoses to the corresponding retinal conditions automatically. Check that the independent test cohort was not used in either model's development. Exact duplicate files and repeated identifiers are rejected, but these checks cannot establish cohort independence.

From the repo root, run `python ml/evaluation/paired_retfound.py /path/to/private.csv`. Both models use the same pairs with the site's quality checks. Invalid photos stop the run. Document excluded pairs and subgroup coverage. RETFound receives the two cropped views in left-to-right order, with bicubic resizing, center cropping and ImageNet normalization. The classifier concatenates frozen CLS embeddings, trains six class-balanced logistic regressions and selects cutoffs by validation Youden index. The ODIR benchmark uses existing preprocessing and thresholds. The test set is used only for final metrics. Review class counts, uncertainty, sensitivity, specificity, average precision, AUROC and generalization before considering deployment. Successful execution is not clinical validation.

The script creates backend/.weights/paired_probe.json without overwriting an earlier experiment. Review the results privately. The artifact contains fitted coefficients and aggregate metrics. On an adequately provisioned research server with the same dependencies and both files, set RETFOUND_PAIRED_ENABLED=1 and restart. Only enable when authorized for this use and when sharing the aggregate metrics is appropriate. The status endpoint exposes aggregate results, never identifiers or photos. Verify retfound_paired.ready on /api/model/status. A startup failure leaves ODIR selected. Unset the flag and restart to disable the experiment.

References include [the authors' training pipeline](https://github.com/HORIZONHealthcare/Med_DINOv3/tree/9d4cc10739dd539c1f791225a76f1f0e91d201b2) and [the paired baseline](https://huggingface.co/sally77/odir5k-dual-eye-convnext). This paired classifier is a project-specific adaptation.
