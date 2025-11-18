from flask import Flask, request, jsonify, render_template
import main

app = Flask(__name__)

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

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)