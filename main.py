<<<<<<< HEAD

from fastapi import FastAPI
from pydantic import BaseModel
import pandas as pd
import joblib
from contextlib import asynccontextmanager
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

ml_model = {} #{"model":"credit_risk_model.pkl"}






@asynccontextmanager
async def lifespan(app: FastAPI):
    ml_model['model'] = joblib.load('credit_risk_model.pkl')
    ml_model['threshold'] = joblib.load('best_threshold.pkl')

    yield

    ml_model.clear()

app = FastAPI(lifespan=lifespan)



#The only columns that user will see and provide inputs.
class LoanApplication(BaseModel): #Pydantic Model (Validation)
    person_age: int
    person_income: float
    person_home_ownership: str
    person_emp_length: float
    loan_intent: str
    loan_grade: str
    loan_amnt: float
    loan_int_rate: float
    loan_percent_income: float
    cb_person_default_on_file: str
    cb_person_cred_hist_length: int



@app.post('/predict')
def predict(data : LoanApplication):
    input_df = pd.DataFrame([data.dict()])

    probability = ml_model['model'].predict_proba(input_df)[:, 1][0]

    prediction = int(probability >= ml_model["threshold"])

    return {
        "default_probability": probability,
        "default_prediction": prediction,
        "threshold": ml_model["threshold"],
        "Result": "High Risk" if prediction == 1 else "Low Risk"
    }

app.mount("/", StaticFiles(directory="static", html=True),name="static")
=======
from contextlib import asynccontextmanager
from pathlib import Path
import traceback

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "credit_risk_model.pkl"
THRESHOLD_PATH = BASE_DIR / "best_threshold.pkl"

FEATURE_ORDER = [
    "person_age", "person_income", "person_home_ownership",
    "person_emp_length", "loan_intent", "loan_grade", "loan_amnt",
    "loan_int_rate", "loan_percent_income", "cb_person_default_on_file",
    "cb_person_cred_hist_length",
]

ml_model = {}


def to_float(value) -> float:
    if isinstance(value, dict):
        value = value.get("threshold", value.get("best_threshold"))
    return float(np.asarray(value).reshape(-1)[0])


@asynccontextmanager
async def lifespan(app: FastAPI):
    ml_model["model"] = joblib.load(MODEL_PATH)
    ml_model["threshold"] = to_float(joblib.load(THRESHOLD_PATH))
    print("Model loaded. Threshold =", ml_model["threshold"], flush=True)
    yield
    ml_model.clear()


app = FastAPI(title="Credit Risk Prediction API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class LoanApplication(BaseModel):
    person_age: int = Field(..., ge=18, le=100)
    person_income: float = Field(..., gt=0)
    person_home_ownership: str
    person_emp_length: float = Field(..., ge=0, le=60)
    loan_intent: str
    loan_grade: str
    loan_amnt: float = Field(..., gt=0)
    loan_int_rate: float = Field(..., ge=0, le=100)
    loan_percent_income: float = Field(..., ge=0, le=1)
    cb_person_default_on_file: str
    cb_person_cred_hist_length: int = Field(..., ge=0)


@app.get("/")
def home():
    return {"message": "Credit Risk API is running. Open /docs to test."}


@app.get("/debug")
def debug():
    model = ml_model.get("model")
    return {
        "keys": list(ml_model.keys()),
        "model_type": type(model).__name__ if model is not None else None,
        "threshold": ml_model.get("threshold"),
    }


@app.post("/predict")
def predict(data: LoanApplication):
    if "model" not in ml_model:
        raise HTTPException(status_code=503, detail="Model is not loaded.")
    try:
        record = data.model_dump() if hasattr(data, "model_dump") else data.dict()
        for col in ("person_home_ownership", "loan_intent",
                    "loan_grade", "cb_person_default_on_file"):
            record[col] = str(record[col]).strip().upper()

        input_df = pd.DataFrame([record])[FEATURE_ORDER]

        probability = float(ml_model["model"].predict_proba(input_df)[0][1])
        threshold = float(ml_model["threshold"])
        prediction = int(probability >= threshold)

        return {
            "default_probability": round(probability, 4),
            "default_prediction": prediction,
            "threshold": round(threshold, 4),
            "Result": "High Risk" if prediction == 1 else "Low Risk",
        }
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"{type(e).__name__}: {e}")
>>>>>>> 6e4081dabe839226c6ef22f1fe55dd575c590e41
