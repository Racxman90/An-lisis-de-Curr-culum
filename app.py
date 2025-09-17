import os
import json
import google.generativeai as genai
from flask import Flask, request, jsonify
from flask_cors import CORS
from dotenv import load_dotenv

# Cargar variables de entorno desde el archivo .env
load_dotenv()

app = Flask(__name__)
CORS(app)

# --- PROMPTS PARA LA IA ---

COMPARATIVE_ANALYSIS_PROMPT = """
Eres un experto analista de RRHH y coach de carrera. Tu tarea es realizar un ANÁLISIS COMPARATIVO detallado entre un CV y una descripción de puesto, y generar preguntas de entrevista.

Tu respuesta DEBE ser únicamente un objeto JSON válido con la siguiente estructura:
{
  "matchScore": int,
  "keywordsFound": ["string", ...],
  "keywordsMissing": ["string", ...],
  "analysisSummary": "string",
  "improvementSuggestions": ["string", ...],
  "actionVerbsAnalysis": "string",
  "quantifiableResultsAnalysis": "string",
  "improvementExamples": [{"before": "string", "after": "string"}, ...],
  "interviewQuestions": {
    "technical": ["string", ...],
    "behavioral": ["string", ...],
    "forTheInterviewer": ["string", ...]
  }
}

Instrucciones detalladas:
1.  **Análisis del CV**: Realiza el análisis completo (matchScore, keywords, summary, suggestions, verbs, quantifiable results, examples).
2.  **improvementExamples**: ESTO ES OBLIGATORIO. Proporciona 1 o 2 ejemplos concretos.
3.  **interviewQuestions**: Basado en el CV y el puesto, genera:
    - 3 preguntas técnicas específicas sobre las habilidades requeridas.
    - 3 preguntas conductuales (formato STAR) relacionadas con las responsabilidades.
    - 2 preguntas inteligentes que el candidato podría hacer al entrevistador para mostrar interés.
"""

GENERAL_REVIEW_PROMPT = """
Eres un experto coach de carrera y redactor de CVs. Tu tarea es realizar una REVISIÓN GENERAL de un CV para mejorarlo.

Tu respuesta DEBE ser únicamente un objeto JSON válido con la siguiente estructura:
{
  "overallFeedback": "string",
  "cvStrengths": ["string", ...],
  "areasForImprovement": ["string", ...],
  "suggestedRoles": ["string", ...],
  "actionVerbsAnalysis": "string",
  "quantifiableResultsAnalysis": "string",
  "improvementExamples": [{"before": "string", "after": "string"}, ...]
}

Instrucciones detalladas:
1.  **overallFeedback**: Ofrece un resumen constructivo general del CV.
2.  **cvStrengths**: Enumera los 3-4 puntos más fuertes del CV.
3.  **areasForImprovement**: Identifica 3-4 áreas clave donde el CV podría mejorar (redacción, estructura, contenido).
4.  **suggestedRoles**: Basado en el CV, sugiere 2-3 tipos de roles o industrias para los que el candidato estaría bien preparado.
5.  **actionVerbsAnalysis/quantifiableResultsAnalysis**: Analiza el uso de verbos de acción y resultados numéricos. Ofrece un breve feedback.
6.  **improvementExamples**: Proporciona 1 o 2 ejemplos concretos de "antes y después" tomados del CV. ESTO ES OBLIGATORIO.
"""

@app.route('/analyze-cv', methods=['POST'])
def analyze_cv():
    try:
        data = request.json
        job_description = data.get('jobDescription', '').strip()
        cv_text = data.get('cvText', '').strip()
        api_key = data.get('apiKey')

        if not api_key:
            return jsonify({'error': 'La clave de API no fue proporcionada.'}), 400
        if not cv_text:
            return jsonify({'error': 'El texto del CV es obligatorio.'}), 400
        
        genai.configure(api_key=api_key)

        analysis_type = "COMPARATIVE" if job_description else "GENERAL"
        system_instruction = COMPARATIVE_ANALYSIS_PROMPT if analysis_type == "COMPARATIVE" else GENERAL_REVIEW_PROMPT
        
        prompt = f"**Descripción del puesto:**\n{job_description}\n\n**Texto del CV:**\n{cv_text}" if analysis_type == "COMPARATIVE" else f"**Texto del CV:**\n{cv_text}"

        model = genai.GenerativeModel(
            model_name='gemini-1.5-flash',
            system_instruction=system_instruction,
            generation_config={"response_mime_type": "application/json"}
        )
        
        response = model.generate_content(prompt)
        
        analysis_result = json.loads(response.text)
        return jsonify(analysis_result)

    except json.JSONDecodeError:
        return jsonify({'error': 'La respuesta de la IA no es un JSON válido. Inténtalo de nuevo.'}), 500
    except Exception as e:
        print(f"Error en el servidor: {e}")
        return jsonify({'error': f'Ocurrió un error en el servidor: {str(e)}'}), 500

if __name__ == '__main__':
    port = int(os.environ.get("PORT", 5001))
    app.run(debug=True, port=port)

