// Mobile Web / PWA Polyfill for chrome.storage.local
if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
  window.chrome = window.chrome || {};
  window.chrome.storage = {
    local: {
      get: (keys, callback) => {
        const result = {};
        const keyList = Array.isArray(keys)
          ? keys
          : typeof keys === 'string'
          ? [keys]
          : keys && typeof keys === 'object'
          ? Object.keys(keys)
          : Object.keys(localStorage);

        keyList.forEach((k) => {
          const raw = localStorage.getItem('ssn_' + k);
          if (raw !== null) {
            try {
              result[k] = JSON.parse(raw);
            } catch {
              result[k] = raw;
            }
          } else if (keys && typeof keys === 'object' && !Array.isArray(keys)) {
            result[k] = keys[k];
          }
        });
        if (callback) callback(result);
        return Promise.resolve(result);
      },
      set: (items, callback) => {
        Object.entries(items).forEach(([k, v]) => {
          localStorage.setItem('ssn_' + k, JSON.stringify(v));
        });
        if (callback) callback();
        return Promise.resolve();
      },
      remove: (keys, callback) => {
        const keyList = Array.isArray(keys) ? keys : [keys];
        keyList.forEach((k) => localStorage.removeItem('ssn_' + k));
        if (callback) callback();
        return Promise.resolve();
      }
    }
  };
}

const DEFAULT_SUBJECTS = [
    "Programming",
    "Logical functions",
    "PC security and privacy",
    "Computer systems",
    "HTML programming",
    "CSS programming",
    "JavaScript programming",
    "Communication skills",
    "HIV and AIDS",
    "Analytical methods of computing",
    "Other"
];

const GEMINI_MODEL = "gemini-3.5-flash-lite";

const subjectInput = document.getElementById('subject');
const questionInput = document.getElementById('question');
const answerInput = document.getElementById('answer');
const saveButton = document.getElementById('saveButton');
const updateButton = document.getElementById('updateButton');
const cancelButton = document.getElementById('cancelButton');
const statusMessage = document.getElementById('statusMessage');

const toggleAddSubject = document.getElementById('toggleAddSubject');
const customSubjectBox = document.getElementById('customSubjectBox');
const newSubjectInput = document.getElementById('newSubjectInput');
const saveSubjectButton = document.getElementById('saveSubjectButton');
const cancelSubjectButton = document.getElementById('cancelSubjectButton');

const noteCountBadge = document.getElementById('noteCount');
const searchInput = document.getElementById('searchInput');
const filterSubject = document.getElementById('filterSubject');
const aiTutorToggle = document.getElementById('aiTutorToggle');
const flashcardToggle = document.getElementById('flashcardToggle');
const quizModeToggle = document.getElementById('quizModeToggle');
const exportButton = document.getElementById('exportButton');
const importButton = document.getElementById('importButton');
const importFileInput = document.getElementById('importFileInput');
const notesList = document.getElementById('noteList');

const aiTutorContainer = document.getElementById('aiTutorContainer');
const closeAiTutorBtn = document.getElementById('closeAiTutorBtn');
const toggleApiKeyBtn = document.getElementById('toggleApiKeyBtn');
const apiKeyBox = document.getElementById('apiKeyBox');
const geminiApiKeyInput = document.getElementById('geminiApiKeyInput');
const saveApiKeyBtn = document.getElementById('saveApiKeyBtn');
const toggleGenerateQaBtn = document.getElementById('toggleGenerateQaBtn');
const explainSimpleBtn = document.getElementById('explainSimpleBtn');
const generateQaBox = document.getElementById('generateQaBox');
const rawLectureText = document.getElementById('rawLectureText');
const runGenerateQaBtn = document.getElementById('runGenerateQaBtn');
const chatMessages = document.getElementById('chatMessages');
const chatInput = document.getElementById('chatInput');
const sendChatBtn = document.getElementById('sendChatBtn');

const quizContainer = document.getElementById('quizContainer');
const quizProgress = document.getElementById('quizProgress');
const quizScore = document.getElementById('quizScore');
const quizSubject = document.getElementById('quizSubject');
const quizQuestion = document.getElementById('quizQuestion');
const quizAnswer = document.getElementById('quizAnswer');
const quizRevealBtn = document.getElementById('quizRevealBtn');
const quizGradeButtons = document.getElementById('quizGradeButtons');
const quizCorrectBtn = document.getElementById('quizCorrectBtn');
const quizWrongBtn = document.getElementById('quizWrongBtn');
const quizEndButtons = document.getElementById('quizEndButtons');
const quizRestartBtn = document.getElementById('quizRestartBtn');
const quizExitBtn = document.getElementById('quizExitBtn');

let editingNoteId = null;
let isFlashcardMode = false;
let isQuizMode = false;

let quizDeck = [];
let currentQuizIndex = 0;
let score = 0;

function showStatus(text, color) {
    statusMessage.textContent = text;
    statusMessage.style.color = color;
}

async function loadSubjects(selectedValue = null) {
    const data = await chrome.storage.local.get('customSubjects');
    const customSubjects = data.customSubjects || [];
    const allSubjects = [...DEFAULT_SUBJECTS, ...customSubjects];

    const currentFormVal = selectedValue || subjectInput.value || DEFAULT_SUBJECTS[0];
    const currentFilterVal = filterSubject.value || 'ALL';

    subjectInput.replaceChildren();
    filterSubject.replaceChildren();

    const allOption = document.createElement('option');
    allOption.value = 'ALL';
    allOption.textContent = 'All Subjects';
    filterSubject.appendChild(allOption);

    for (const subj of allSubjects) {
        const opt1 = document.createElement('option');
        opt1.value = subj;
        opt1.textContent = subj;
        subjectInput.appendChild(opt1);

        const opt2 = document.createElement('option');
        opt2.value = subj;
        opt2.textContent = subj;
        filterSubject.appendChild(opt2);
    }

    if (allSubjects.includes(currentFormVal)) {
        subjectInput.value = currentFormVal;
    }
    if (currentFilterVal === 'ALL' || allSubjects.includes(currentFilterVal)) {
        filterSubject.value = currentFilterVal;
    }
}

toggleAddSubject.addEventListener('click', function() {
    customSubjectBox.style.display = 'flex';
    newSubjectInput.focus();
});

// Delete Custom Subject
const deleteSubjectBtn = document.getElementById('deleteSubjectBtn');

if (deleteSubjectBtn) {
  deleteSubjectBtn.addEventListener('click', () => {
    const subjectSelectEl = document.getElementById('subject');
    const selectedSubject = subjectSelectEl ? subjectSelectEl.value : '';

    if (!selectedSubject || selectedSubject === 'General') {
      alert('Default subjects cannot be deleted.');
      return;
    }

    if (!confirm(`Delete subject "${selectedSubject}"? Any notes under it will move to General.`)) {
      return;
    }

    chrome.storage.local.get({ customSubjects: [], subjects: [], notes: [] }, (data) => {
      // Remove from whichever array your popup.js uses for subjects
      const updatedCustom = data.customSubjects.filter((s) => s !== selectedSubject);
      const updatedSubjects = data.subjects.filter((s) => s !== selectedSubject);

      // Reassign notes under the deleted subject to 'General' so nothing is lost
      const updatedNotes = data.notes.map((note) =>
        note.subject === selectedSubject ? { ...note, subject: 'General' } : note
      );

      chrome.storage.local.set(
        { customSubjects: updatedCustom, subjects: updatedSubjects, notes: updatedNotes },
        () => {
          // Reload subjects dropdown & notes list using your existing render functions
          if (typeof loadSubjects === 'function') loadSubjects();
          if (typeof renderSubjects === 'function') renderSubjects();
          if (typeof renderNotes === 'function') renderNotes();
          if (typeof loadNotes === 'function') loadNotes();
        }
      );
    });
  });
}


cancelSubjectButton.addEventListener('click', function() {
    customSubjectBox.style.display = 'none';
    newSubjectInput.value = '';
});

saveSubjectButton.addEventListener('click', async function() {
    const newSubj = newSubjectInput.value.trim();
    if (!newSubj) {
        showStatus('Please enter a subject name.', 'red');
        return;
    }

    const data = await chrome.storage.local.get('customSubjects');
    const customSubjects = data.customSubjects || [];
    const allSubjects = [...DEFAULT_SUBJECTS, ...customSubjects];

    if (allSubjects.some(s => s.toLowerCase() === newSubj.toLowerCase())) {
        showStatus('That subject already exists.', 'red');
        return;
    }

    customSubjects.push(newSubj);
    await chrome.storage.local.set({ customSubjects: customSubjects });

    newSubjectInput.value = '';
    customSubjectBox.style.display = 'none';
    await loadSubjects(newSubj);
    showStatus(`Added subject "${newSubj}"!`, 'green');
});

async function checkPendingSelection() {
    const data = await chrome.storage.local.get('pendingSelection');
    if (data.pendingSelection) {
        answerInput.value = data.pendingSelection;
        questionInput.focus();
        showStatus('Highlighted text loaded! Add a topic and click Save.', 'blue');
        await chrome.storage.local.remove('pendingSelection');
    }
}

saveButton.addEventListener('click', async function() {
    const subject = subjectInput.value.trim();
    const question = questionInput.value.trim();
    const answer = answerInput.value.trim();

    if (question === '' || answer === '') {
        showStatus('Please enter a question and answer.', 'red');
        return;
    }

    const result = await chrome.storage.local.get('notes');
    const notes = result.notes || [];

    notes.push({
        id: Date.now(),
        subject: subject,
        question: question,
        answer: answer
    });

    await chrome.storage.local.set({ notes: notes });

    showStatus('Note saved successfully!', 'green');
    questionInput.value = '';
    answerInput.value = '';
    displaySavedNotes();
});

async function getFilteredNotes() {
    const result = await chrome.storage.local.get('notes');
    const allNotes = result.notes || [];
    const searchTerm = searchInput.value.toLowerCase().trim();
    const selectedSubject = filterSubject.value;

    const filtered = allNotes.filter(function(note) {
        const matchesSubject = selectedSubject === 'ALL' || note.subject === selectedSubject;
        const matchesSearch =
            (note.question || '').toLowerCase().includes(searchTerm) ||
            (note.answer || '').toLowerCase().includes(searchTerm);
        return matchesSubject && matchesSearch;
    });

    return { allNotes, filtered };
}

async function displaySavedNotes() {
    if (!notesList) return;

    try {
        const { allNotes, filtered } = await getFilteredNotes();

        const searchTerm = searchInput.value.trim();
        const selectedSubject = filterSubject.value;
        const countLabel = filtered.length === 1 ? '1 note' : `${filtered.length} notes`;
        noteCountBadge.textContent = selectedSubject === 'ALL' && searchTerm === ''
            ? countLabel
            : `${filtered.length} of ${allNotes.length}`;

        notesList.replaceChildren();

        if (allNotes.length === 0) {
            notesList.textContent = 'No saved notes yet.';
            return;
        }

        if (filtered.length === 0) {
            notesList.textContent = 'No notes match your search or filter.';
            return;
        }

        for (const note of filtered) {
            const card = document.createElement('div');
            card.className = 'note-card';

            const subjectEl = document.createElement('h4');
            subjectEl.textContent = note.subject || 'Uncategorized';

            const questionEl = document.createElement('p');
            questionEl.innerHTML = '<strong>Q:</strong> ';
            questionEl.append(document.createTextNode(note.question || ''));

            const answerEl = document.createElement('p');
            answerEl.innerHTML = '<strong>A:</strong> ';
            answerEl.append(document.createTextNode(note.answer || ''));

            if (isFlashcardMode) {
                answerEl.style.display = 'none';
            }

            const actionsDiv = document.createElement('div');
            actionsDiv.className = 'card-actions';

            if (isFlashcardMode) {
                const revealButton = document.createElement('button');
                revealButton.textContent = 'Show Answer';
                revealButton.style.backgroundColor = '#5c3d99';

                revealButton.addEventListener('click', function() {
                    const isHidden = answerEl.style.display === 'none';
                    answerEl.style.display = isHidden ? 'block' : 'none';
                    revealButton.textContent = isHidden ? 'Hide Answer' : 'Show Answer';
                });

                actionsDiv.appendChild(revealButton);
            }

            const editButton = document.createElement('button');
            editButton.textContent = 'Edit';
            editButton.style.backgroundColor = '#2e7d32';

            editButton.addEventListener('click', async function() {
                await loadSubjects(note.subject);
                questionInput.value = note.question;
                answerInput.value = note.answer;
                editingNoteId = note.id;

                saveButton.style.display = 'none';
                updateButton.style.display = 'block';
                cancelButton.style.display = 'block';
                showStatus('Editing your note...', 'blue');
            });

            const deleteButton = document.createElement('button');
            deleteButton.textContent = 'Delete';
            deleteButton.style.backgroundColor = '#c62828';

            deleteButton.addEventListener('click', async function() {
                const currentData = await chrome.storage.local.get('notes');
                const updatedNotes = (currentData.notes || []).filter(savedNote => savedNote.id !== note.id);
                await chrome.storage.local.set({ notes: updatedNotes });
                displaySavedNotes();
            });

            actionsDiv.append(editButton, deleteButton);
            card.append(subjectEl, questionEl, answerEl, actionsDiv);
            notesList.appendChild(card);
        }
    } catch (error) {
        console.error('Error retrieving notes from storage:', error);
        notesList.textContent = 'Could not load notes. Please try again.';
    }
}

updateButton.addEventListener('click', async function() {
    const subject = subjectInput.value.trim();
    const question = questionInput.value.trim();
    const answer = answerInput.value.trim();

    if (question === '' || answer === '') {
        showStatus('Please enter a question and answer.', 'red');
        return;
    }

    const result = await chrome.storage.local.get('notes');
    const notes = result.notes || [];

    const updatedNotes = notes.map(function(note) {
        if (note.id === editingNoteId) {
            return { ...note, subject: subject, question: question, answer: answer };
        }
        return note;
    });

    await chrome.storage.local.set({ notes: updatedNotes });
    resetForm();
    showStatus('Note updated successfully!', 'green');
    displaySavedNotes();
});

cancelButton.addEventListener('click', function() {
    resetForm();
    showStatus('Edit canceled.', 'blue');
});

function resetForm() {
    editingNoteId = null;
    subjectInput.value = DEFAULT_SUBJECTS[0];
    questionInput.value = '';
    answerInput.value = '';
    saveButton.style.display = 'block';
    updateButton.style.display = 'none';
    cancelButton.style.display = 'none';
}

// --- GEMINI AI STUDY TUTOR LOGIC ---

function appendChatMessage(text, sender) {
  const msgDiv = document.createElement('div');
  msgDiv.className = sender === 'user' ? 'chat-msg user-msg' : 'chat-msg ai-msg';
  msgDiv.textContent = text;
  chatMessages.appendChild(msgDiv);

  // 1. Scroll the inner chat box to the newest message
  chatMessages.scrollTop = chatMessages.scrollHeight;

  // 2. Scroll the popup window so the chat input stays visible
  chatMessages.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  return msgDiv;
}


async function callGeminiAPI(promptText, systemInstructionText) {
    const data = await chrome.storage.local.get('geminiApiKey');
    const apiKey = data.geminiApiKey;

    if (!apiKey) {
        apiKeyBox.style.display = 'block';
        throw new Error('Missing API key. Please paste your Gemini API key above and click Save.');
    }

const url = "https://generativelanguage.googleapis.com/v1beta/models/" + GEMINI_MODEL + ":generateContent";

    const requestBody = {
        system_instruction: {
            parts: [{ text: systemInstructionText }]
        },
        contents: [
            {
                role: "user",
                parts: [{ text: promptText }]
            }
        ]
    };

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey
        },
        body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        const errMsg = errData.error?.message || `API Error (${response.status})`;
        throw new Error(errMsg);
    }

    const result = await response.json();
    const reply = result.candidates && result.candidates[0] && result.candidates[0].content && result.candidates[0].content.parts && result.candidates[0].content.parts[0] ? result.candidates[0].content.parts[0].text : null;

    if (!reply) {
        throw new Error('No response received from Gemini.');
    }
    return reply;
}

aiTutorToggle.addEventListener('click', async function() {
    const isVisible = aiTutorContainer.style.display === 'block';
    aiTutorContainer.style.display = isVisible ? 'none' : 'block';

    if (!isVisible) {
        const data = await chrome.storage.local.get('geminiApiKey');
        if (!data.geminiApiKey) {
            apiKeyBox.style.display = 'block';
        }
    }
});

closeAiTutorBtn.addEventListener('click', function() {
    aiTutorContainer.style.display = 'none';
});

toggleApiKeyBtn.addEventListener('click', async function() {
    const isVisible = apiKeyBox.style.display === 'block';
    apiKeyBox.style.display = isVisible ? 'none' : 'block';
    if (!isVisible) {
        const data = await chrome.storage.local.get('geminiApiKey');
        if (data.geminiApiKey) {
            geminiApiKeyInput.value = data.geminiApiKey;
        }
    }
});

saveApiKeyBtn.addEventListener('click', async function() {
    const key = geminiApiKeyInput.value.trim();
    if (!key) {
        showStatus('Please enter a valid API key.', 'red');
        return;
    }
    await chrome.storage.local.set({ geminiApiKey: key });
    apiKeyBox.style.display = 'none';
    showStatus('Gemini API key saved!', 'green');
});

async function handleChatSend(customPrompt = null) {
    const userText = customPrompt || chatInput.value.trim();
    if (!userText) return;

    if (!customPrompt) {
        chatInput.value = '';
    }

    appendChatMessage(userText, 'user');
    const loadingBubble = appendChatMessage('Thinking...', 'ai');
    sendChatBtn.disabled = true;

    try {
        const { allNotes } = await getFilteredNotes();
        const notesContext = allNotes.length > 0
            ? allNotes.map(n => `[Subject: ${n.subject}] Q: ${n.question} | A: ${n.answer}`).join('\n')
            : 'No saved notes yet.';

        const systemInstruction =
            "You are a helpful, encouraging study tutor built into a student's Smart Study Notes extension. " +
            "Use the student's saved notes below as your primary reference when answering questions. " +
            "Explain difficult concepts clearly in simple everyday words with short sentences.\n\n" +
            "SAVED NOTES:\n" + notesContext;

        const aiReply = await callGeminiAPI(userText, systemInstruction);
        loadingBubble.textContent = aiReply;
    } catch (error) {
        loadingBubble.textContent = `Error: ${error.message}`;
        loadingBubble.style.color = '#c62828';
    } finally {
        sendChatBtn.disabled = false;
    }
}

sendChatBtn.addEventListener('click', () => handleChatSend());
chatInput.addEventListener('keypress', function(e) {
    if (e.key === 'Enter') handleChatSend();
});

explainSimpleBtn.addEventListener('click', function() {
    const topic = questionInput.value.trim() || chatInput.value.trim();
    if (!topic) {
        chatInput.value = "Explain ";
        chatInput.focus();
        showStatus('Type a topic in the chat box to explain it simply.', 'blue');
        return;
    }
    handleChatSend(`Explain "${topic}" in simple, easy-to-understand terms with a quick example.`);
});

toggleGenerateQaBtn.addEventListener('click', function() {
    const isVisible = generateQaBox.style.display === 'block';
    generateQaBox.style.display = isVisible ? 'none' : 'block';
});

runGenerateQaBtn.addEventListener('click', async function() {
    const lectureText = rawLectureText.value.trim();
    if (!lectureText) {
        showStatus('Please paste some study text first.', 'red');
        return;
    }

    runGenerateQaBtn.disabled = true;
    runGenerateQaBtn.textContent = 'Generating flashcards...';
    const loadingBubble = appendChatMessage('Generating Q&A flashcards from your text...', 'ai');

      try {
       const keyData = await chrome.storage.local.get('geminiApiKey');
  const apiKey = keyData.geminiApiKey || geminiApiKeyInput.value.trim();

  if (!apiKey) {
    throw new Error('Please enter and save your Gemini API Key first.');
  }


    const systemInstruction =
      "Extract key study concepts from the user's text and return ONLY a valid JSON array of objects. " +
      "Each object must have exactly two string keys: \"question\" and \"answer\". " +
      "Do not wrap the output in markdown code blocks or add any extra text.";

const url = "https://generativelanguage.googleapis.com/v1beta/models/" + GEMINI_MODEL + ":generateContent?key=" + encodeURIComponent(apiKey);


    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemInstruction }]
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: lectureText }]
          }
        ]
      })
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error?.message || 'Failed to connect to Gemini API.');
    }

    const rawResponse = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleanedJson = rawResponse.replace(/```json|```/gi, '').trim();
    const generatedCards = JSON.parse(cleanedJson);

        if (!Array.isArray(generatedCards) || generatedCards.length === 0) {
            throw new Error('Could not parse flashcards from AI response.');
        }

        const storageData = await chrome.storage.local.get('notes');
        const existingNotes = storageData.notes || [];
        const targetSubject = subjectInput.value || 'Other';

        let added = 0;
        for (const card of generatedCards) {
            if (card.question && card.answer) {
                existingNotes.push({
                    id: Date.now() + added,
                    subject: targetSubject,
                    question: card.question.trim(),
                    answer: card.answer.trim()
                });
                added++;
            }
        }

        await chrome.storage.local.set({ notes: existingNotes });
        rawLectureText.value = '';
        generateQaBox.style.display = 'none';
        loadingBubble.textContent = `Success! Created and saved ${added} new flashcard(s) under "${targetSubject}".`;
        displaySavedNotes();
    } catch (error) {
        loadingBubble.textContent = `Error generating flashcards: ${error.message}`;
        loadingBubble.style.color = '#c62828';
    } finally {
        runGenerateQaBtn.disabled = false;
        runGenerateQaBtn.textContent = 'Create & Save Flashcards';
    }
});
// --- SHUFFLED QUIZ MODE LOGIC ---

function shuffleArray(array) {
    const copy = [...array];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

async function startQuiz() {
    const { filtered } = await getFilteredNotes();
    if (filtered.length === 0) {
        showStatus('No notes available to quiz! Add notes or clear filters.', 'red');
        return;
    }

    isQuizMode = true;
    quizDeck = shuffleArray(filtered);
    currentQuizIndex = 0;
    score = 0;

    quizModeToggle.textContent = 'Exit Quiz';
    quizModeToggle.style.backgroundColor = '#c62828';
    notesList.style.display = 'none';
    quizContainer.style.display = 'block';

    renderQuizCard();
}

function exitQuiz() {
    isQuizMode = false;
    quizModeToggle.textContent = 'Quiz Mode';
    quizModeToggle.style.backgroundColor = '#0d6efd';
    quizContainer.style.display = 'none';
    notesList.style.display = 'block';
    displaySavedNotes();
}

function renderQuizCard() {
    quizEndButtons.style.display = 'none';

    if (currentQuizIndex >= quizDeck.length) {
        const percentage = Math.round((score / quizDeck.length) * 100);
        quizProgress.textContent = 'Quiz Complete!';
        quizScore.textContent = `Final: ${score}/${quizDeck.length}`;
        quizSubject.textContent = 'RESULTS';
        quizQuestion.textContent = `You scored ${score} out of ${quizDeck.length} (${percentage}%).`;
        quizAnswer.style.display = 'none';
        quizRevealBtn.style.display = 'none';
        quizGradeButtons.style.display = 'none';
        quizEndButtons.style.display = 'flex';
        return;
    }

    const currentCard = quizDeck[currentQuizIndex];
    quizProgress.textContent = `Question ${currentQuizIndex + 1} of ${quizDeck.length}`;
    quizScore.textContent = `Score: ${score}`;
    quizSubject.textContent = currentCard.subject || 'Uncategorized';
    quizQuestion.textContent = currentCard.question;
    quizAnswer.textContent = currentCard.answer;

    quizAnswer.style.display = 'none';
    quizRevealBtn.style.display = 'block';
    quizGradeButtons.style.display = 'none';
}

quizModeToggle.addEventListener('click', function() {
    if (isQuizMode) exitQuiz();
    else startQuiz();
});

quizRevealBtn.addEventListener('click', function() {
    quizAnswer.style.display = 'block';
    quizRevealBtn.style.display = 'none';
    quizGradeButtons.style.display = 'flex';
});

quizCorrectBtn.addEventListener('click', function() {
    score++;
    currentQuizIndex++;
    renderQuizCard();
});

quizWrongBtn.addEventListener('click', function() {
    currentQuizIndex++;
    renderQuizCard();
});

quizRestartBtn.addEventListener('click', startQuiz);
quizExitBtn.addEventListener('click', exitQuiz);

// --- FILTERS, FLASHCARD, EXPORT & IMPORT ---

searchInput.addEventListener('input', function() {
    if (isQuizMode) startQuiz();
    else displaySavedNotes();
});

filterSubject.addEventListener('change', function() {
    if (isQuizMode) startQuiz();
    else displaySavedNotes();
});

flashcardToggle.addEventListener('click', function() {
    if (isQuizMode) exitQuiz();
    isFlashcardMode = !isFlashcardMode;
    flashcardToggle.textContent = isFlashcardMode ? 'Flashcard: ON' : 'Flashcard: OFF';
    flashcardToggle.style.backgroundColor = isFlashcardMode ? '#3b236b' : '#5c3d99';
    displaySavedNotes();
});

exportButton.addEventListener('click', async function() {
    const result = await chrome.storage.local.get('notes');
    const notes = result.notes || [];

    if (notes.length === 0) {
        showStatus('No notes available to export.', 'red');
        return;
    }

    const dataStr = JSON.stringify(notes, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const today = new Date().toISOString().slice(0, 10);
    const downloadLink = document.createElement('a');
    downloadLink.href = url;
    downloadLink.download = `smart-study-notes-${today}.json`;
    downloadLink.click();

    URL.revokeObjectURL(url);
    showStatus('Notes exported!', 'green');
});

importButton.addEventListener('click', function() {
    importFileInput.click();
});

importFileInput.addEventListener('change', function(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async function(e) {
        try {
            const importedNotes = JSON.parse(e.target.result);
            if (!Array.isArray(importedNotes)) {
                showStatus('Invalid backup file format.', 'red');
                return;
            }

            const result = await chrome.storage.local.get(['notes', 'customSubjects']);
            const existingNotes = result.notes || [];
            const customSubjects = result.customSubjects || [];
            const existingIds = new Set(existingNotes.map(n => n.id));

            let addedCount = 0;
            for (const item of importedNotes) {
                if (item.question && item.answer && !existingIds.has(item.id)) {
                    const subj = item.subject || 'Other';
                    existingNotes.push({
                        id: item.id || Date.now() + addedCount,
                        subject: subj,
                        question: item.question,
                        answer: item.answer
                    });
                    if (!DEFAULT_SUBJECTS.includes(subj) && !customSubjects.includes(subj)) {
                        customSubjects.push(subj);
                    }
                    addedCount++;
                }
            }

            await chrome.storage.local.set({ notes: existingNotes, customSubjects: customSubjects });
            await loadSubjects();
            showStatus(`Imported ${addedCount} new note(s)!`, 'green');
            displaySavedNotes();
        } catch (err) {
            showStatus('Error reading backup file.', 'red');
        }
        importFileInput.value = '';
    };
    reader.readAsText(file);
});

// Initialize on popup open
async function init() {
    await loadSubjects();
    await checkPendingSelection();
    await displaySavedNotes();
}

init();
// Dark Mode Toggle
const themeToggleBtn = document.getElementById('themeToggleBtn');

chrome.storage.local.get(['darkMode'], (result) => {
  if (result.darkMode) {
    document.body.classList.add('dark-mode');
    if (themeToggleBtn) themeToggleBtn.textContent = '☀️';
  }
});

if (themeToggleBtn) {
  themeToggleBtn.addEventListener('click', () => {
    const isDark = document.body.classList.toggle('dark-mode');
    themeToggleBtn.textContent = isDark ? '☀️' : '🌙';
    chrome.storage.local.set({ darkMode: isDark });
  });
}
