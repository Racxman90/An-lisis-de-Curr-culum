document.addEventListener('DOMContentLoaded', () => {
    // --- ELEMENTOS DEL DOM ---
    const jobDescriptionEl = document.getElementById('job-description');
    const cvTextEl = document.getElementById('cv-text');
    const cvFileEl = document.getElementById('cv-file');
    const analyzeButton = document.getElementById('analyze-button');
    const clearButton = document.getElementById('clear-button');
    const loader = document.getElementById('loader');
    const buttonText = document.getElementById('button-text');
    const fileNameEl = document.getElementById('file-name');

    // --- MODAL ---
    const openModalBtn = document.getElementById('open-api-modal-btn');
    const closeModalBtn = document.getElementById('close-modal');
    const saveApiKeyBtn = document.getElementById('save-api-key');
    const apiKeyInput = document.getElementById('api-key-input');
    const apiModal = document.getElementById('api-modal');

    // --- SECCIÓN DE RESULTADOS ---
    const resultsSection = document.getElementById('results-section');
    const resultsTitle = document.getElementById('results-title');
    const comparativeResultsEl = document.getElementById('comparative-results');
    const generalResultsEl = document.getElementById('general-results');

    // --- MENSAJES ---
    const errorElement = document.getElementById('error-message');
    const successElement = document.getElementById('success-message');

    // --- EVENTOS ---
    analyzeButton.addEventListener('click', analyzeCV);
    cvFileEl.addEventListener('change', handleFileSelect);
    clearButton.addEventListener('click', clearInputs);
    openModalBtn.addEventListener('click', () => apiModal.classList.remove('hidden'));
    closeModalBtn.addEventListener('click', () => apiModal.classList.add('hidden'));
    saveApiKeyBtn.addEventListener('click', saveApiKey);
    window.addEventListener('click', (e) => e.target === apiModal && apiModal.classList.add('hidden'));

    // --- FUNCIONES ---

    function saveApiKey() {
        const apiKey = apiKeyInput.value.trim();
        if (apiKey) {
            localStorage.setItem('geminiApiKey', apiKey);
            apiModal.classList.add('hidden');
            showSuccess('API Key guardada correctamente.');
        } else {
            showError('El campo de la API Key no puede estar vacío.');
        }
    }

    function clearInputs() {
        jobDescriptionEl.value = '';
        cvTextEl.value = '';
        fileNameEl.textContent = '';
        cvFileEl.value = '';
        resultsSection.classList.add('hidden');
        hideMessages();
    }

    async function handleFileSelect(event) {
        const file = event.target.files[0];
        hideMessages();
        if (!file) return;

        fileNameEl.textContent = file.name;
        cvTextEl.value = 'Cargando...';

        try {
            const arrayBuffer = await file.arrayBuffer();
            const result = await mammoth.extractRawText({ arrayBuffer });
            cvTextEl.value = result.value;
        } catch (error) {
            showError('Error al procesar el archivo .docx.');
            cvTextEl.value = '';
        }
    }

    async function analyzeCV() {
        hideMessages();
        const apiKey = localStorage.getItem('geminiApiKey');
        if (!apiKey) {
            showError('Por favor, configura tu API Key usando el ícono de la llave.');
            return;
        }

        const jobDescription = jobDescriptionEl.value.trim();
        const cvText = cvTextEl.value.trim();
        if (!cvText) {
            showError('El campo del CV es obligatorio.');
            return;
        }

        setLoadingState(true);

        try {
            const response = await fetch('http://127.0.0.1:5001/analyze-cv', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ jobDescription, cvText, apiKey })
            });

            const result = await response.json();
            if (!response.ok) throw new Error(result.error || 'Ocurrió un error en el servidor.');

            displayResults(result);

        } catch (error) {
            showError(error.message);
        } finally {
            setLoadingState(false);
        }
    }

    function displayResults(data) {
        comparativeResultsEl.classList.add('hidden');
        generalResultsEl.classList.add('hidden');

        if (data.matchScore !== undefined) {
            resultsTitle.textContent = 'Resultados del Análisis Comparativo';
            displayComparativeResults(data);
            comparativeResultsEl.classList.remove('hidden');
        } else {
            resultsTitle.textContent = 'Resultados de la Revisión General';
            displayGeneralResults(data);
            generalResultsEl.classList.remove('hidden');
        }
        resultsSection.classList.remove('hidden');
        resultsSection.scrollIntoView({ behavior: 'smooth' });
    }

    function displayComparativeResults(data) {
        document.getElementById('match-score').textContent = `${data.matchScore}%`;
        document.getElementById('progress-fill').style.width = `${data.matchScore}%`;
        document.getElementById('analysis-summary').textContent = data.analysisSummary;
        document.getElementById('action-verbs-analysis-comp').textContent = data.actionVerbsAnalysis;
        document.getElementById('quantifiable-results-analysis-comp').textContent = data.quantifiableResultsAnalysis;

        renderList(document.getElementById('improvement-suggestions'), data.improvementSuggestions);
        renderKeywords(document.getElementById('skills-found-chart'), 'Palabras Clave Encontradas', data.keywordsFound, 'green');
        renderKeywords(document.getElementById('skills-missing-chart'), 'Palabras Clave Faltantes', data.keywordsMissing, 'red');
        renderImprovementExamples(document.getElementById('improvement-examples-comp'), data.improvementExamples);
        
        if (data.interviewQuestions) {
            renderList(document.getElementById('technical-questions'), data.interviewQuestions.technical);
            renderList(document.getElementById('behavioral-questions'), data.interviewQuestions.behavioral);
            renderList(document.getElementById('interviewer-questions'), data.interviewQuestions.forTheInterviewer);
        }
    }

    function displayGeneralResults(data) {
        document.getElementById('overall-feedback').textContent = data.overallFeedback;
        document.getElementById('action-verbs-analysis-gen').textContent = data.actionVerbsAnalysis;
        document.getElementById('quantifiable-results-analysis-gen').textContent = data.quantifiableResultsAnalysis;
        
        renderList(document.getElementById('cv-strengths'), data.cvStrengths);
        renderList(document.getElementById('areas-for-improvement'), data.areasForImprovement);
        renderList(document.getElementById('suggested-roles'), data.suggestedRoles);
        renderImprovementExamples(document.getElementById('improvement-examples-gen'), data.improvementExamples);
    }
    
    // --- FUNCIONES DE AYUDA ---

    function renderImprovementExamples(container, examples) {
        container.innerHTML = '';
        if (examples?.length > 0) {
            examples.forEach(example => {
                const exampleEl = document.createElement('div');
                exampleEl.className = 'p-3 bg-gray-50 rounded-lg border border-gray-200';
                
                const beforeEl = document.createElement('p');
                beforeEl.className = 'text-sm';
                beforeEl.innerHTML = `<span class="font-semibold">Antes:</span> <span class="text-red-600">“${example.before}”</span>`;

                const afterEl = document.createElement('p');
                afterEl.className = 'text-sm mt-1';
                afterEl.innerHTML = `<span class="font-semibold">Después:</span> <span class="text-green-600">“${example.after}”</span>`;
                
                exampleEl.appendChild(beforeEl);
                exampleEl.appendChild(afterEl);
                container.appendChild(exampleEl);
            });
        } else {
            container.innerHTML = '<p class="text-xs text-gray-500">No se generaron ejemplos para este análisis.</p>';
        }
    }
    
    function renderList(container, items) {
        container.innerHTML = '';
        if (items?.length > 0) {
            items.forEach(itemText => {
                const li = document.createElement('li');
                li.textContent = itemText;
                container.appendChild(li);
            });
        } else {
            container.innerHTML = '<li>No hay elementos para mostrar.</li>';
        }
    }
    
    function renderKeywords(container, title, keywords, color) {
        container.innerHTML = `<h4 class="font-semibold text-gray-700 mb-2">${title}</h4>`;
        const keywordsContainer = document.createElement('div');
        keywordsContainer.className = 'flex flex-wrap gap-2';
        if (keywords?.length > 0) {
            keywords.forEach(keyword => {
                const badge = document.createElement('span');
                badge.className = `text-xs font-medium px-2.5 py-1 rounded-full bg-${color}-100 text-${color}-800`;
                badge.textContent = keyword;
                keywordsContainer.appendChild(badge);
            });
        } else {
            keywordsContainer.innerHTML = `<p class="text-xs text-gray-500">Ninguna.</p>`;
        }
        container.appendChild(keywordsContainer);
    }

    function setLoadingState(isLoading) {
        analyzeButton.disabled = isLoading;
        buttonText.textContent = isLoading ? 'Analizando...' : 'Analizar CV';
        loader.classList.toggle('hidden', !isLoading);
        if (isLoading) resultsSection.classList.add('hidden');
    }

    function showMessage(element, message) {
        hideMessages();
        element.innerHTML = `<strong class="font-bold">Éxito:</strong> <span class="block sm:inline">${message}</span>`;
        if (element === errorElement) {
             element.innerHTML = `<strong class="font-bold">Error:</strong> <span class="block sm:inline">${message}</span>`;
        }
        element.classList.remove('hidden');
        setTimeout(() => element.classList.add('hidden'), 5000);
    }

    function showError(message) { showMessage(errorElement, message); }
    function showSuccess(message) { showMessage(successElement, message); }
    function hideMessages() {
        errorElement.classList.add('hidden');
        successElement.classList.add('hidden');
    }
});

