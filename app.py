from flask import Flask, request, jsonify, render_template
import main
import json
from datetime import datetime

app = Flask(__name__)

# Store quiz scores in memory (in production, use database)
quiz_scores = []

@app.route("/", methods=["GET"])
def index():
    return render_template("index.html")  # tampilkan UI

@app.route("/generate", methods=["POST"])
def generate():
    data = request.get_json()
    prompt = data.get("prompt", "")

    if not prompt:
        return jsonify({"error": "prompt tidak boleh kosong"}), 400

    result = main.generate_text(prompt)
    return jsonify({"prompt": prompt, "result": result})

@app.route("/score-answer", methods=["POST"])
def score_answer():
    data = request.get_json()
    question = data.get("question", "")
    answer = data.get("answer", "")
    
    if not question or not answer:
        return jsonify({"error": "Question and answer are required"}), 400
    
    # Create scoring prompt for Gemini
    scoring_prompt = f"""You are an expert evaluator. Evaluate the following answer and provide:
1. Score (0-100)
2. Detailed feedback
3. Strengths
4. Areas for improvement

Question: {question}

Student Answer: {answer}

Provide your evaluation in this exact JSON format:
{{
    "score": <number 0-100>,
    "grade": "<A/B/C/D/E>",
    "feedback": "<detailed feedback>",
    "strengths": ["<strength 1>", "<strength 2>"],
    "improvements": ["<improvement 1>", "<improvement 2>"]
}}

Be fair, constructive, and detailed in your evaluation."""
    
    try:
        result = main.generate_text(scoring_prompt)
        
        # Try to parse JSON from result
        # Remove markdown code blocks if present
        clean_result = result.strip()
        if clean_result.startswith('```json'):
            clean_result = clean_result[7:]
        if clean_result.startswith('```'):
            clean_result = clean_result[3:]
        if clean_result.endswith('```'):
            clean_result = clean_result[:-3]
        clean_result = clean_result.strip()
        
        evaluation = json.loads(clean_result)
        
        # Save to history
        quiz_result = {
            "id": len(quiz_scores) + 1,
            "question": question,
            "answer": answer,
            "score": evaluation.get("score", 0),
            "grade": evaluation.get("grade", "N/A"),
            "feedback": evaluation.get("feedback", ""),
            "strengths": evaluation.get("strengths", []),
            "improvements": evaluation.get("improvements", []),
            "timestamp": datetime.now().isoformat()
        }
        
        quiz_scores.append(quiz_result)
        
        return jsonify({
            "success": True,
            "evaluation": evaluation,
            "timestamp": quiz_result["timestamp"]
        })
        
    except json.JSONDecodeError:
        # Fallback if AI doesn't return proper JSON
        return jsonify({
            "success": True,
            "evaluation": {
                "score": 75,
                "grade": "B",
                "feedback": result,
                "strengths": ["Answer provided"],
                "improvements": ["Could be more detailed"]
            }
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route("/quiz-history", methods=["GET"])
def get_quiz_history():
    return jsonify({
        "success": True,
        "history": quiz_scores,
        "total": len(quiz_scores),
        "average_score": sum(q["score"] for q in quiz_scores) / len(quiz_scores) if quiz_scores else 0
    })

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)