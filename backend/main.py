import json
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from agent import run_agent

app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
# TODO: before deploying, replace "*" with your Vercel URL

class Ask(BaseModel):
    question: str

@app.post("/run")
async def run(a: Ask):
    async def gen():
        async for ev in run_agent(a.question):
            yield f"data: {json.dumps(ev, default=str)}\n\n"
    return StreamingResponse(gen(), media_type="text/event-stream")

class Approve(BaseModel):
    title: str
    owner: str
    details: str

@app.post("/approve")
def approve(t: Approve):
    return {"ticket_id": "TKT-1042", **t.model_dump(), "status": "created"}