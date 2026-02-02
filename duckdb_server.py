import duckdb
import json
from flask import Flask, request, jsonify
import os

app = Flask(__name__)

@app.route("/health")
def health():
    return jsonify({"status": "OK"})

@app.route("/query", methods=["POST"])
def query():
    data = request.json
    query = data.get("query", "")
    try:
        os.makedirs("/data/vectorstores", exist_ok=True)
        conn = duckdb.connect("/data/vectorstores/duckdb.duckdb")
        result = conn.execute(query).fetchall()
        return jsonify({"result": result})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8123)
