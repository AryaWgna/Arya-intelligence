let chatHistory = [];
        let allChats = [];
        let currentChatId = null;
        let attachedFiles = [];
        let currentMode = 'general';
        let currentModel = 'gemini-1.5-flash';
        let pendingModalAction = null;
        
        // Quiz Mode
        let isQuizMode = false;
        let currentQuestion = '';
        let quizHistory = [];
        
        // Voice Recognition
        let recognition = null;
        let isRecording = false;
        let currentVoiceLang = 'en-US';
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        
        // Text-to-Speech
        let isSpeaking = false;
        let currentUtterance = null;
        const synth = window.speechSynthesis;

        // Initialize Voice Recognition
        function initVoiceRecognition() {
            if (SpeechRecognition) {
                recognition = new SpeechRecognition();
                recognition.continuous = true;
                recognition.interimResults = true;
                recognition.lang = currentVoiceLang;
                
                recognition.onstart = () => {
                    isRecording = true;
                    updateVoiceButton();
                };
                
                recognition.onend = () => {
                    isRecording = false;
                    updateVoiceButton();
                };
                
                recognition.onresult = (event) => {
                    let interimTranscript = '';
                    let finalTranscript = '';
                    
                    for (let i = event.resultIndex; i < event.results.length; i++) {
                        const transcript = event.results[i][0].transcript;
                        if (event.results[i].isFinal) {
                            finalTranscript += transcript + ' ';
                        } else {
                            interimTranscript += transcript;
                        }
                    }
                    
                    const input = document.getElementById('messageInput');
                    if (finalTranscript) {
                        // Check for voice commands
                        const command = finalTranscript.toLowerCase().trim();
                        
                        if (command === 'send' || command === 'kirim' || command === 'send message' || command === 'kirim pesan') {
                            // Stop recording and send the message
                            recognition.stop();
                            if (input.value.trim()) {
                                sendMessage();
                            }
                        } else {
                            // Add text to input
                            input.value += finalTranscript;
                            autoResize(input);
                            document.getElementById('sendBtn').disabled = !input.value.trim();
                        }
                    }
                };
                
                recognition.onerror = (event) => {
                    console.error('Speech recognition error:', event.error);
                    isRecording = false;
                    updateVoiceButton();
                    
                    if (event.error === 'not-allowed') {
                        showToast('Microphone access denied', 'error');
                    } else if (event.error === 'no-speech') {
                        showToast('No speech detected', 'error');
                    } else {
                        showToast('Voice recognition error', 'error');
                    }
                };
            }
        }
        
        function toggleVoiceRecording() {
            if (!SpeechRecognition) {
                showToast('Voice recognition not supported in this browser', 'error');
                return;
            }
            
            if (!recognition) {
                initVoiceRecognition();
            }
            
            if (isRecording) {
                recognition.stop();
                showToast('Voice recording stopped', 'success');
            } else {
                // Update language before starting
                recognition.lang = currentVoiceLang;
                
                // Request microphone permission first
                if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
                    navigator.mediaDevices.getUserMedia({ audio: true })
                        .then(() => {
                            recognition.start();
                            showToast('Listening... Speak now', 'success');
                        })
                        .catch((err) => {
                            showToast('Microphone access denied', 'error');
                        });
                } else {
                    recognition.start();
                    showToast('Listening... Speak now', 'success');
                }
            }
        }
        
        function updateVoiceButton() {
            const voiceBtn = document.getElementById('voiceBtn');
            if (voiceBtn) {
                if (isRecording) {
                    voiceBtn.classList.add('recording');
                    voiceBtn.innerHTML = '<i class="fas fa-microphone-slash"></i>';
                    voiceBtn.title = 'Stop recording';
                } else {
                    voiceBtn.classList.remove('recording');
                    voiceBtn.innerHTML = '<i class="fas fa-microphone"></i>';
                    voiceBtn.title = 'Voice input';
                }
            }
        }
        
        function toggleVoiceLanguageDropdown() {
            const dropdown = document.getElementById('voiceLangDropdown');
            dropdown.classList.toggle('show');
        }
        
        function selectVoiceLanguage(langCode, langName, flag) {
            currentVoiceLang = langCode;
            
            // Extract short code from langCode (e.g., 'en-US' -> 'US', 'id-ID' -> 'ID')
            const shortCode = langCode.split('-')[1] || langCode.split('-')[0].toUpperCase();
            
            // Update display with short code
            const langDisplay = document.getElementById('currentVoiceLang');
            if (langDisplay) {
                langDisplay.textContent = shortCode;
            }
            
            // Update active state
            const dropdown = document.getElementById('voiceLangDropdown');
            const langOptions = dropdown.querySelectorAll('.voice-lang-option');
            langOptions.forEach(opt => opt.classList.remove('active'));
            event.target.closest('.voice-lang-option').classList.add('active');
            
            // Close dropdown
            dropdown.classList.remove('show');
            
            // Save to localStorage
            localStorage.setItem('aryaVoiceLang', langCode);
            
            showToast(`Voice language: ${langName}`, 'success');
        }
        
        // Text-to-Speech Functions
        function speakText(text) {
            if (!synth) {
                console.error('Speech synthesis not supported');
                return;
            }
            
            // Stop any ongoing speech
            stopSpeaking();
            
            // Clean text from markdown and HTML
            const cleanText = text
                .replace(/<[^>]*>/g, '')
                .replace(/```[\s\S]*?```/g, '')
                .replace(/`([^`]+)`/g, '$1')
                .replace(/\*\*([^*]+)\*\*/g, '$1')
                .replace(/\*([^*]+)\*/g, '$1');
            
            currentUtterance = new SpeechSynthesisUtterance(cleanText);
            currentUtterance.lang = currentVoiceLang;
            currentUtterance.rate = 1.0;
            currentUtterance.pitch = 1.0;
            currentUtterance.volume = 1.0;
            
            currentUtterance.onstart = () => {
                isSpeaking = true;
                updateSpeakButtons(true);
            };
            
            currentUtterance.onend = () => {
                isSpeaking = false;
                currentUtterance = null;
                updateSpeakButtons(false);
            };
            
            currentUtterance.onerror = () => {
                isSpeaking = false;
                currentUtterance = null;
                updateSpeakButtons(false);
            };
            
            synth.speak(currentUtterance);
        }
        
        function stopSpeaking() {
            if (synth && synth.speaking) {
                synth.cancel();
                isSpeaking = false;
                currentUtterance = null;
                updateSpeakButtons(false);
            }
        }
        
        function toggleSpeak(button) {
            if (isSpeaking) {
                stopSpeaking();
            } else {
                const messageContent = button.closest('.message-content');
                // Find the text div (not attachments or actions)
                const textDivs = Array.from(messageContent.children).filter(child => 
                    !child.classList.contains('message-attachments') && 
                    !child.classList.contains('message-actions')
                );
                
                if (textDivs.length > 0) {
                    const text = textDivs[0].textContent;
                    speakText(text);
                }
            }
        }
        
        function updateSpeakButtons(speaking) {
            const speakButtons = document.querySelectorAll('.speak-btn');
            speakButtons.forEach(btn => {
                if (speaking) {
                    btn.innerHTML = '<i class="fas fa-stop"></i> Stop';
                    btn.classList.add('speaking');
                } else {
                    btn.innerHTML = '<i class="fas fa-volume-up"></i> Speak';
                    btn.classList.remove('speaking');
                }
            });
        }
        
        // Quiz Mode Functions
        function toggleQuizMode() {
            isQuizMode = !isQuizMode;
            const quizBtn = document.querySelector('[onclick="toggleQuizMode()"]');
            
            if (isQuizMode) {
                // Enter Quiz Mode
                quizBtn.innerHTML = '<i class="fas fa-comments"></i> Chat Mode';
                quizBtn.style.background = 'linear-gradient(135deg, #f59e0b, #d97706)';
                document.getElementById('messageInput').placeholder = 'Enter your question for students...';
                showToast('Quiz Mode Activated 📝', 'success');
                
                // Show quiz instructions
                showQuizInstructions();
            } else {
                // Exit Quiz Mode
                quizBtn.innerHTML = '<i class="fas fa-graduation-cap"></i> Quiz Mode';
                quizBtn.style.background = '';
                document.getElementById('messageInput').placeholder = 'Message Arya Intelligence...';
                currentQuestion = '';
                showToast('Chat Mode Activated 💬', 'success');
            }
        }
        
        function showQuizInstructions() {
            const container = document.getElementById('messagesContainer');
            const instructionDiv = document.createElement('div');
            instructionDiv.className = 'quiz-instructions';
            instructionDiv.innerHTML = `
                <div style="text-align: center; padding: 40px; background: rgba(245, 158, 11, 0.1); border-radius: 16px; margin: 20px;">
                    <i class="fas fa-graduation-cap" style="font-size: 48px; color: #f59e0b; margin-bottom: 16px;"></i>
                    <h2 style="color: var(--text-primary); margin-bottom: 12px;">Quiz Mode Active</h2>
                    <p style="color: var(--text-secondary); margin-bottom: 20px;">How to use:</p>
                    <div style="text-align: left; max-width: 500px; margin: 0 auto;">
                        <p style="margin: 8px 0;">1️⃣ Type or speak your question</p>
                        <p style="margin: 8px 0;">2️⃣ Students answer using voice 🎤</p>
                        <p style="margin: 8px 0;">3️⃣ AI will automatically score the answer</p>
                        <p style="margin: 8px 0;">4️⃣ View detailed feedback and scores</p>
                    </div>
                </div>
            `;
            container.appendChild(instructionDiv);
            container.scrollTop = container.scrollHeight;
        }
        
        async function submitQuizAnswer() {
            const input = document.getElementById('messageInput');
            const answer = input.value.trim();
            
            if (!answer || !currentQuestion) {
                showToast('Please provide an answer', 'error');
                return;
            }
            
            // Clear input
            input.value = '';
            input.style.height = 'auto';
            
            // Show answer in chat
            addMessage(`Student Answer: ${answer}`, 'user', false, []);
            
            // Show evaluating indicator
            const evaluatingId = addTypingIndicator();
            
            try {
                const response = await fetch('/score-answer', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        question: currentQuestion,
                        answer: answer
                    })
                });
                
                const data = await response.json();
                removeTypingIndicator(evaluatingId);
                
                if (data.success) {
                    const evaluation = data.evaluation;
                    
                    // Display evaluation result
                    displayEvaluation(evaluation);
                    
                    // Save to quiz history
                    quizHistory.push({
                        question: currentQuestion,
                        answer: answer,
                        ...evaluation,
                        timestamp: data.timestamp
                    });
                    
                    // Save to localStorage
                    localStorage.setItem('quizHistory', JSON.stringify(quizHistory));
                    
                    showToast(`Score: ${evaluation.score}/100 (Grade ${evaluation.grade})`, 'success');
                } else {
                    addMessage('❌ Error evaluating answer', 'ai', true);
                }
            } catch (error) {
                removeTypingIndicator(evaluatingId);
                addMessage('❌ Network Error: ' + error.message, 'ai', true);
                showToast('Failed to evaluate answer', 'error');
            }
        }
        
        function displayEvaluation(evaluation) {
            const container = document.getElementById('messagesContainer');
            const evalDiv = document.createElement('div');
            evalDiv.className = 'evaluation-result';
            
            const scoreColor = evaluation.score >= 80 ? '#10b981' : evaluation.score >= 60 ? '#f59e0b' : '#ef4444';
            
            evalDiv.innerHTML = `
                <div class="message ai">
                    <div class="message-avatar">
                        <i class="fas fa-robot"></i>
                    </div>
                    <div class="message-content" style="background: rgba(26, 26, 36, 0.6); backdrop-filter: blur(10px);">
                        <div style="padding: 20px;">
                            <div style="display: flex; align-items: center; gap: 16px; margin-bottom: 20px;">
                                <div style="font-size: 48px; font-weight: 800; color: ${scoreColor};">
                                    ${evaluation.score}
                                </div>
                                <div>
                                    <div style="font-size: 24px; font-weight: 700; color: ${scoreColor};">
                                        Grade ${evaluation.grade}
                                    </div>
                                    <div style="color: var(--text-secondary); font-size: 14px;">
                                        Out of 100
                                    </div>
                                </div>
                            </div>
                            
                            <div style="margin-bottom: 16px;">
                                <h4 style="color: var(--text-primary); margin-bottom: 8px;">
                                    <i class="fas fa-comment-alt"></i> Feedback
                                </h4>
                                <p style="color: var(--text-secondary); line-height: 1.6;">
                                    ${evaluation.feedback}
                                </p>
                            </div>
                            
                            ${evaluation.strengths && evaluation.strengths.length > 0 ? `
                            <div style="margin-bottom: 16px;">
                                <h4 style="color: #10b981; margin-bottom: 8px;">
                                    <i class="fas fa-check-circle"></i> Strengths
                                </h4>
                                <ul style="margin-left: 20px; color: var(--text-secondary);">
                                    ${evaluation.strengths.map(s => `<li>${s}</li>`).join('')}
                                </ul>
                            </div>
                            ` : ''}
                            
                            ${evaluation.improvements && evaluation.improvements.length > 0 ? `
                            <div>
                                <h4 style="color: #f59e0b; margin-bottom: 8px;">
                                    <i class="fas fa-lightbulb"></i> Areas for Improvement
                                </h4>
                                <ul style="margin-left: 20px; color: var(--text-secondary);">
                                    ${evaluation.improvements.map(i => `<li>${i}</li>`).join('')}
                                </ul>
                            </div>
                            ` : ''}
                        </div>
                    </div>
                </div>
            `;
            
            container.appendChild(evalDiv);
            container.scrollTop = container.scrollHeight;
        }
        
        function viewQuizHistory() {
            if (quizHistory.length === 0) {
                showToast('No quiz history yet', 'error');
                return;
            }
            
            const totalScore = quizHistory.reduce((sum, q) => sum + q.score, 0);
            const avgScore = (totalScore / quizHistory.length).toFixed(1);
            
            let historyHTML = `
                <div style="max-height: 60vh; overflow-y: auto;">
                    <div style="background: linear-gradient(135deg, #6366f1, #8b5cf6); padding: 20px; border-radius: 12px; margin-bottom: 20px; text-align: center;">
                        <h3 style="color: white; margin-bottom: 8px;">📊 Quiz Statistics</h3>
                        <div style="display: flex; justify-content: space-around; margin-top: 16px;">
                            <div>
                                <div style="font-size: 32px; font-weight: 800; color: white;">${quizHistory.length}</div>
                                <div style="color: rgba(255,255,255,0.8); font-size: 14px;">Total Quizzes</div>
                            </div>
                            <div>
                                <div style="font-size: 32px; font-weight: 800; color: white;">${avgScore}</div>
                                <div style="color: rgba(255,255,255,0.8); font-size: 14px;">Average Score</div>
                            </div>
                        </div>
                    </div>
            `;
            
            quizHistory.forEach((quiz, index) => {
                const scoreColor = quiz.score >= 80 ? '#10b981' : quiz.score >= 60 ? '#f59e0b' : '#ef4444';
                const date = new Date(quiz.timestamp).toLocaleString();
                
                historyHTML += `
                    <div style="background: rgba(26, 26, 36, 0.6); padding: 16px; border-radius: 12px; margin-bottom: 12px; border-left: 4px solid ${scoreColor};">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                            <strong style="color: var(--text-primary);">Quiz #${index + 1}</strong>
                            <span style="color: ${scoreColor}; font-weight: 700; font-size: 18px;">${quiz.score}/100</span>
                        </div>
                        <div style="color: var(--text-secondary); font-size: 13px; margin-bottom: 8px;">
                            <i class="fas fa-clock"></i> ${date}
                        </div>
                        <div style="margin-top: 8px;">
                            <div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 4px;">Question:</div>
                            <div style="color: var(--text-primary); font-size: 14px; margin-bottom: 8px;">${quiz.question}</div>
                            <div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 4px;">Answer:</div>
                            <div style="color: var(--text-primary); font-size: 14px;">${quiz.answer.substring(0, 100)}${quiz.answer.length > 100 ? '...' : ''}</div>
                        </div>
                    </div>
                `;
            });
            
            historyHTML += '</div>';
            
            showCustomModal('Quiz History', historyHTML);
        }
        
        function showCustomModal(title, content) {
            const modal = document.getElementById('confirmModal');
            const modalTitle = document.getElementById('modalTitle');
            const modalBody = document.getElementById('modalBody');
            const modalSubtitle = document.getElementById('modalSubtitle');
            const confirmBtn = document.getElementById('modalConfirmBtn');
            const cancelBtn = modal.querySelector('.modal-btn-cancel');
            
            modalTitle.textContent = title;
            modalSubtitle.textContent = '';
            modalBody.innerHTML = content;
            confirmBtn.style.display = 'none';
            cancelBtn.textContent = 'Close';
            
            modal.classList.add('show');
        }

        // Initialize
        document.addEventListener('DOMContentLoaded', () => {
            const input = document.getElementById('messageInput');
            input.addEventListener('input', () => {
                const sendBtn = document.getElementById('sendBtn');
                sendBtn.disabled = !input.value.trim() && attachedFiles.length === 0;
            });

            // Load saved chats from localStorage
            loadChatsFromStorage();
            renderChatHistory();
            
            // Load saved mode
            const savedMode = localStorage.getItem('aryaMode');
            if (savedMode) {
                currentMode = savedMode;
                const modeNames = { general: 'General', coding: 'Coding', creative: 'Creative', analyst: 'Analyst' };
                document.getElementById('currentModeName').textContent = modeNames[savedMode];
                const badge = document.getElementById('currentModeBadge');
                badge.textContent = modeNames[savedMode];
                badge.className = `mode-badge ${savedMode}`;
            }
            
            // Load saved model
            const savedModel = localStorage.getItem('aryaModel');
            if (savedModel) {
                currentModel = savedModel;
            }
            
            // Load saved voice language
            const savedVoiceLang = localStorage.getItem('aryaVoiceLang');
            if (savedVoiceLang) {
                currentVoiceLang = savedVoiceLang;
                // Update display with short code
                const shortCode = savedVoiceLang.split('-')[1] || savedVoiceLang.split('-')[0].toUpperCase();
                const langDisplay = document.getElementById('currentVoiceLang');
                if (langDisplay) {
                    langDisplay.textContent = shortCode;
                }
            }
            
            // Load quiz history
            const savedQuizHistory = localStorage.getItem('quizHistory');
            if (savedQuizHistory) {
                try {
                    quizHistory = JSON.parse(savedQuizHistory);
                } catch (e) {
                    quizHistory = [];
                }
            }
            
            // Load last active chat if exists
            if (allChats.length > 0) {
                const lastChatId = localStorage.getItem('lastActiveChatId');
                if (lastChatId && allChats.find(c => c.id === lastChatId)) {
                    loadChat(lastChatId);
                } else {
                    loadChat(allChats[0].id);
                }
            }
            
            // Initialize voice recognition
            initVoiceRecognition();
        });

        function toggleModeDropdown() {
            const dropdown = document.getElementById('modeDropdown');
            dropdown.classList.toggle('show');
        }

        function selectMode(mode) {
            currentMode = mode;
            const modeNames = {
                general: 'General',
                coding: 'Coding',
                creative: 'Creative',
                analyst: 'Analyst'
            };

            const modeIcons = {
                general: '💬',
                coding: '💻',
                creative: '✨',
                analyst: '📊'
            };

            // Update UI
            document.getElementById('currentModeName').textContent = modeNames[mode];
            const badge = document.getElementById('currentModeBadge');
            badge.textContent = modeNames[mode];
            badge.className = `mode-badge ${mode}`;

            // Update active state in AI Modes section only
            const dropdown = document.getElementById('modeDropdown');
            const modeOptions = dropdown.querySelectorAll('.mode-option');
            modeOptions.forEach((opt, index) => {
                if (index < 4) { // Only first 4 are AI modes
                    opt.classList.remove('active');
                }
            });
            event.target.closest('.mode-option').classList.add('active');

            // Close dropdown
            dropdown.classList.remove('show');

            // Save to localStorage
            localStorage.setItem('aryaMode', mode);

            showToast(`Switched to ${modeNames[mode]} Mode ${modeIcons[mode]}`, 'success');
        }

        function selectModel(model) {
            currentModel = model;
            const modelNames = {
                'gemini-1.5-flash': 'Gemini 1.5 Flash',
                'gemini-1.5-pro': 'Gemini 1.5 Pro',
                'gemini-2.0-flash': 'Gemini 2.0 Flash'
            };

            // Update model version display
            document.querySelector('.model-version').textContent = modelNames[model];

            // Update active state in Models section only
            const dropdown = document.getElementById('modeDropdown');
            const modelOptions = Array.from(dropdown.querySelectorAll('.mode-option')).slice(5); // Models start at index 5
            modelOptions.forEach(opt => opt.classList.remove('active'));
            event.target.closest('.mode-option').classList.add('active');

            // Close dropdown
            dropdown.classList.remove('show');

            // Save to localStorage
            localStorage.setItem('aryaModel', model);

            showToast(`Switched to ${modelNames[model]} ⚡`, 'success');
        }

        function showProModal() {
            showConfirmModal(
                'Premium Feature',
                'Upgrade Required',
                'This model requires a Google AI API upgrade with higher quota limits. The free tier only supports Gemini 1.5 Flash. Upgrade your API key to access Pro and experimental models.',
                () => {
                    window.open('https://ai.google.dev/pricing', '_blank');
                },
                'info'
            );
            document.getElementById('modalConfirmBtn').innerHTML = '<i class="fas fa-external-link-alt"></i> View Pricing';
        }

        // Close dropdown when clicking outside
        document.addEventListener('click', (e) => {
            const dropdown = document.getElementById('modeDropdown');
            const selector = document.querySelector('.model-selector');
            if (dropdown && selector && !selector.contains(e.target)) {
                dropdown.classList.remove('show');
            }
            
            // Close voice language dropdown
            const voiceLangDropdown = document.getElementById('voiceLangDropdown');
            const voiceLangSelector = document.querySelector('.voice-lang-selector');
            if (voiceLangDropdown && voiceLangSelector && !voiceLangSelector.contains(e.target)) {
                voiceLangDropdown.classList.remove('show');
            }
        });

        function getModePrompt() {
            const prompts = {
                general: '',
                coding: 'You are an expert programming assistant. Provide clear, well-commented code examples and detailed technical explanations. ',
                creative: 'You are a creative writing assistant. Be imaginative, descriptive, and engaging in your responses. ',
                analyst: 'You are a data analyst and researcher. Provide detailed, analytical responses with structured information and insights. '
            };
            return prompts[currentMode] || '';
        }

        function toggleSidebar() {
            const sidebar = document.getElementById('sidebar');
            sidebar.classList.toggle('collapsed');
        }

        function newChat() {
            // Create new chat
            const chatId = 'chat_' + Date.now();
            currentChatId = chatId;
            chatHistory = [];
            
            const newChatObj = {
                id: chatId,
                title: 'New Chat',
                messages: [],
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };
            
            allChats.unshift(newChatObj);
            saveChatsToStorage();
            renderChatHistory();
            clearChatDisplay();
            showToast('New chat started', 'success');
        }

        function loadChatsFromStorage() {
            const saved = localStorage.getItem('aryaChats');
            if (saved) {
                try {
                    allChats = JSON.parse(saved);
                } catch (e) {
                    allChats = [];
                }
            }
        }

        function saveChatsToStorage() {
            localStorage.setItem('aryaChats', JSON.stringify(allChats));
            if (currentChatId) {
                localStorage.setItem('lastActiveChatId', currentChatId);
            }
        }

        function updateCurrentChat() {
            if (!currentChatId) return;
            
            const chat = allChats.find(c => c.id === currentChatId);
            if (chat) {
                chat.messages = chatHistory;
                chat.updatedAt = new Date().toISOString();
                
                // Update title from first user message
                if (chatHistory.length > 0) {
                    const firstUserMsg = chatHistory.find(m => m.type === 'user');
                    if (firstUserMsg && chat.title === 'New Chat') {
                        chat.title = firstUserMsg.text.substring(0, 50) + (firstUserMsg.text.length > 50 ? '...' : '');
                    }
                }
                
                saveChatsToStorage();
                renderChatHistory();
            }
        }

        function renderChatHistory() {
            const container = document.getElementById('chatHistory');
            
            if (allChats.length === 0) {
                container.innerHTML = `
                    <div style="padding: 20px; text-align: center; color: var(--text-secondary); font-size: 13px;">
                        <i class="fas fa-comments" style="font-size: 24px; margin-bottom: 8px; opacity: 0.5;"></i>
                        <div>No chat history yet</div>
                    </div>
                `;
                return;
            }
            
            container.innerHTML = allChats.map(chat => `
                <div class="chat-item ${chat.id === currentChatId ? 'active' : ''}" onclick="loadChat('${chat.id}')">
                    <i class="fas fa-comment-dots"></i>
                    <div style="flex: 1; overflow: hidden;">
                        <div style="font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                            ${chat.title}
                        </div>
                        <div style="font-size: 11px; opacity: 0.6; margin-top: 2px;">
                            ${formatDate(chat.updatedAt)}
                        </div>
                    </div>
                    <button class="delete-chat-btn" onclick="deleteChat(event, '${chat.id}')" title="Delete chat">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            `).join('');
        }

        function loadChat(chatId) {
            const chat = allChats.find(c => c.id === chatId);
            if (!chat) return;
            
            currentChatId = chatId;
            chatHistory = chat.messages || [];
            localStorage.setItem('lastActiveChatId', chatId);
            
            // Clear attachments
            attachedFiles = [];
            renderAttachedFiles();
            
            // Clear and render messages
            const container = document.getElementById('messagesContainer');
            container.innerHTML = '';
            
            if (chatHistory.length === 0) {
                showWelcomeScreen();
            } else {
                chatHistory.forEach(msg => {
                    addMessageToDOM(msg.text, msg.type, msg.isError || false, msg.attachments || []);
                });
            }
            
            renderChatHistory();
        }

        function deleteChat(event, chatId) {
            event.stopPropagation();
            
            showConfirmModal(
                'Delete Chat',
                'Are you sure?',
                'This chat will be permanently deleted. This action cannot be undone.',
                () => {
                    allChats = allChats.filter(c => c.id !== chatId);
                    saveChatsToStorage();
                    
                    if (currentChatId === chatId) {
                        if (allChats.length > 0) {
                            loadChat(allChats[0].id);
                        } else {
                            currentChatId = null;
                            chatHistory = [];
                            clearChatDisplay();
                        }
                    }
                    
                    renderChatHistory();
                    showToast('Chat deleted', 'success');
                }
            );
        }

        function formatDate(dateStr) {
            const date = new Date(dateStr);
            const now = new Date();
            const diffMs = now - date;
            const diffMins = Math.floor(diffMs / 60000);
            const diffHours = Math.floor(diffMs / 3600000);
            const diffDays = Math.floor(diffMs / 86400000);
            
            if (diffMins < 1) return 'Just now';
            if (diffMins < 60) return `${diffMins}m ago`;
            if (diffHours < 24) return `${diffHours}h ago`;
            if (diffDays < 7) return `${diffDays}d ago`;
            
            return date.toLocaleDateString();
        }

        function clearChat() {
            if (!currentChatId) {
                newChat();
                return;
            }
            
            showConfirmModal(
                'Clear Chat',
                'Clear all messages?',
                'All messages in this chat will be removed. This action cannot be undone.',
                () => {
                    chatHistory = [];
                    updateCurrentChat();
                    clearChatDisplay();
                    showToast('Chat cleared', 'success');
                },
                'warning'
            );
        }

        function clearChatDisplay() {
            const container = document.getElementById('messagesContainer');
            showWelcomeScreen();
        }

        function showWelcomeScreen() {
            const container = document.getElementById('messagesContainer');
            container.innerHTML = `
                <div class="welcome-screen" id="welcomeScreen">
                    <div class="welcome-logo">
                        <i class="fas fa-brain"></i>
                    </div>
                    <h1 class="welcome-title">Arya Intelligence</h1>
                    <p class="welcome-subtitle">Your Next-Generation AI Assistant • Powered by Gemini AI</p>
                    
                    <div class="suggestions">
                        <div class="suggestion-card" onclick="useSuggestion('Explain quantum computing in simple terms')">
                            <div class="suggestion-icon">💡</div>
                            <div class="suggestion-text">Explain quantum computing in simple terms</div>
                        </div>
                        <div class="suggestion-card" onclick="useSuggestion('Write a creative story about space exploration')">
                            <div class="suggestion-icon">✨</div>
                            <div class="suggestion-text">Write a creative story about space exploration</div>
                        </div>
                        <div class="suggestion-card" onclick="useSuggestion('Help me plan a healthy meal for the week')">
                            <div class="suggestion-icon">🍎</div>
                            <div class="suggestion-text">Help me plan a healthy meal for the week</div>
                        </div>
                        <div class="suggestion-card" onclick="useSuggestion('Teach me a new programming concept')">
                            <div class="suggestion-icon">💻</div>
                            <div class="suggestion-text">Teach me a new programming concept</div>
                        </div>
                    </div>
                </div>
            `;
        }

        function useSuggestion(text) {
            document.getElementById('messageInput').value = text;
            document.getElementById('sendBtn').disabled = false;
            sendMessage();
        }

        function autoResize(textarea) {
            textarea.style.height = 'auto';
            textarea.style.height = Math.min(textarea.scrollHeight, 200) + 'px';
        }

        function handleFileSelect(event) {
            const files = Array.from(event.target.files);
            
            files.forEach(file => {
                // Check file size (max 10MB)
                if (file.size > 10 * 1024 * 1024) {
                    showToast(`File ${file.name} is too large (max 10MB)`, 'error');
                    return;
                }
                
                const fileObj = {
                    id: 'file_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
                    file: file,
                    name: file.name,
                    size: file.size,
                    type: file.type,
                    preview: null
                };
                
                // Generate preview for images
                if (file.type.startsWith('image/')) {
                    const reader = new FileReader();
                    reader.onload = (e) => {
                        fileObj.preview = e.target.result;
                        attachedFiles.push(fileObj);
                        renderAttachedFiles();
                    };
                    reader.readAsDataURL(file);
                } else {
                    attachedFiles.push(fileObj);
                    renderAttachedFiles();
                }
            });
            
            // Reset input
            event.target.value = '';
        }

        function renderAttachedFiles() {
            const container = document.getElementById('attachedFilesContainer');
            
            if (attachedFiles.length === 0) {
                container.innerHTML = '';
                return;
            }
            
            container.innerHTML = attachedFiles.map(file => {
                const icon = getFileIcon(file.type, file.name);
                const sizeStr = formatFileSize(file.size);
                
                return `
                    <div class="file-chip">
                        <div class="file-chip-content">
                            ${file.preview ? 
                                `<img src="${file.preview}" class="file-preview" alt="${file.name}">` :
                                `<i class="${icon} file-icon"></i>`
                            }
                            <div class="file-info">
                                <div class="file-name">${file.name}</div>
                                <div class="file-size">${sizeStr}</div>
                            </div>
                            <button class="file-remove" onclick="removeFile('${file.id}')">
                                <i class="fas fa-times"></i>
                            </button>
                        </div>
                    </div>
                `;
            }).join('');
        }

        function removeFile(fileId) {
            attachedFiles = attachedFiles.filter(f => f.id !== fileId);
            renderAttachedFiles();
        }

        function getFileIcon(type, name) {
            if (type.startsWith('image/')) return 'fas fa-image';
            if (type.startsWith('video/')) return 'fas fa-video';
            if (type.startsWith('audio/')) return 'fas fa-music';
            if (type === 'application/pdf') return 'fas fa-file-pdf';
            if (type.includes('word') || name.endsWith('.doc') || name.endsWith('.docx')) return 'fas fa-file-word';
            if (type.includes('excel') || name.endsWith('.xls') || name.endsWith('.xlsx') || name.endsWith('.csv')) return 'fas fa-file-excel';
            if (type.includes('powerpoint') || name.endsWith('.ppt') || name.endsWith('.pptx')) return 'fas fa-file-powerpoint';
            if (type.includes('zip') || type.includes('rar') || type.includes('7z')) return 'fas fa-file-archive';
            if (name.endsWith('.txt')) return 'fas fa-file-alt';
            return 'fas fa-file';
        }

        function formatFileSize(bytes) {
            if (bytes === 0) return '0 Bytes';
            const k = 1024;
            const sizes = ['Bytes', 'KB', 'MB', 'GB'];
            const i = Math.floor(Math.log(bytes) / Math.log(k));
            return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
        }

        function handleKeyPress(event) {
            if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                sendMessage();
            }
        }

        async function sendMessage() {
            const input = document.getElementById('messageInput');
            const message = input.value.trim();
            
            if (!message && attachedFiles.length === 0) return;

            // Check if in Quiz Mode
            if (isQuizMode) {
                if (!currentQuestion) {
                    // This is the question
                    currentQuestion = message;
                    input.value = '';
                    input.style.height = 'auto';
                    
                    addMessage(`Question: ${message}`, 'user', false, []);
                    addMessage(`Question set! Now students can answer using voice 🎤\n\nSay "send" or "kirim" after speaking your answer to submit it for evaluation.`, 'ai', false, []);
                    
                    document.getElementById('messageInput').placeholder = 'Speak or type your answer...';
                    showToast('Question set! Ready for student answers', 'success');
                    return;
                } else {
                    // This is the answer - submit for scoring
                    submitQuizAnswer();
                    currentQuestion = ''; // Reset for next question
                    document.getElementById('messageInput').placeholder = 'Enter your question for students...';
                    return;
                }
            }

            // Normal chat mode continues below
            // Create new chat if none exists
            if (!currentChatId) {
                newChat();
            }

            // Hide welcome screen
            const welcomeScreen = document.getElementById('welcomeScreen');
            if (welcomeScreen) {
                welcomeScreen.remove();
            }

            // Prepare message with attachments
            const messageData = {
                text: message || '📎 Sent file(s)',
                attachments: attachedFiles.map(f => ({
                    id: f.id,
                    name: f.name,
                    size: f.size,
                    type: f.type,
                    preview: f.preview
                }))
            };

            // Add user message
            addMessage(messageData.text, 'user', false, messageData.attachments);
            
            // Clear input and attachments
            input.value = '';
            input.style.height = 'auto';
            attachedFiles = [];
            renderAttachedFiles();
            document.getElementById('sendBtn').disabled = true;

            // Show typing indicator
            const typingId = addTypingIndicator();

            try {
                // For now, send only text to backend (file upload can be added later)
                const modePrompt = getModePrompt();
                const promptText = modePrompt + (message || 'User sent file(s): ' + messageData.attachments.map(a => a.name).join(', '));
                
                const response = await fetch('/generate', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ prompt: promptText })
                });

                const data = await response.json();
                
                // Remove typing indicator
                removeTypingIndicator(typingId);

                if (data.error) {
                    addMessage('❌ Error: ' + data.error, 'ai', true);
                    showToast('Failed to generate response', 'error');
                } else {
                    addMessage(data.result, 'ai');
                }
            } catch (error) {
                removeTypingIndicator(typingId);
                addMessage('❌ Network Error: ' + error.message, 'ai', true);
                showToast('Connection failed', 'error');
            }
            
            // Save chat after response
            updateCurrentChat();
        }

        function addMessage(text, type, isError = false, attachments = []) {
            // Save to history first
            chatHistory.push({ type, text, isError, attachments, timestamp: new Date().toISOString() });
            
            // Add to DOM
            addMessageToDOM(text, type, isError, attachments);
            
            // Save to storage
            updateCurrentChat();
        }

        function addMessageToDOM(text, type, isError = false, attachments = []) {
            const container = document.getElementById('messagesContainer');
            const messageDiv = document.createElement('div');
            messageDiv.className = `message ${type}`;

            const avatar = document.createElement('div');
            avatar.className = 'message-avatar';
            avatar.innerHTML = type === 'user' ? '<i class="fas fa-user"></i>' : '<i class="fas fa-robot"></i>';

            const content = document.createElement('div');
            content.className = 'message-content';
            
            // Add attachments if any
            if (attachments && attachments.length > 0) {
                const attachmentsDiv = document.createElement('div');
                attachmentsDiv.className = 'message-attachments';
                
                attachments.forEach(att => {
                    if (att.type && att.type.startsWith('image/')) {
                        // Image preview
                        const img = document.createElement('img');
                        img.src = att.preview;
                        img.alt = att.name;
                        img.onclick = () => window.open(att.preview, '_blank');
                        
                        const imgWrapper = document.createElement('div');
                        imgWrapper.className = 'message-attachment';
                        imgWrapper.appendChild(img);
                        attachmentsDiv.appendChild(imgWrapper);
                    } else {
                        // Document preview
                        const icon = getFileIcon(att.type, att.name);
                        const docDiv = document.createElement('div');
                        docDiv.className = 'message-attachment-doc';
                        docDiv.innerHTML = `
                            <i class="${icon} doc-icon"></i>
                            <div>
                                <div style="font-weight: 500; font-size: 14px;">${att.name}</div>
                                <div style="font-size: 12px; color: var(--text-secondary); margin-top: 2px;">${formatFileSize(att.size)}</div>
                            </div>
                        `;
                        attachmentsDiv.appendChild(docDiv);
                    }
                });
                
                content.appendChild(attachmentsDiv);
            }
            
            // Add text content
            if (text) {
                const textDiv = document.createElement('div');
                // Parse markdown for AI messages
                if (type === 'ai' && !isError) {
                    textDiv.innerHTML = formatMessage(text);
                } else {
                    textDiv.textContent = text;
                }
                content.appendChild(textDiv);
            }

            // Add actions for AI messages
            if (type === 'ai' && !isError) {
                const actions = document.createElement('div');
                actions.className = 'message-actions';
                actions.innerHTML = `
                    <button class="msg-action-btn speak-btn" onclick="toggleSpeak(this)">
                        <i class="fas fa-volume-up"></i> Speak
                    </button>
                    <button class="msg-action-btn" onclick="copyMessage(this)">
                        <i class="fas fa-copy"></i> Copy
                    </button>
                    <button class="msg-action-btn" onclick="translateMessage(this, 'id')">
                        <i class="fas fa-language"></i> ID
                    </button>
                    <button class="msg-action-btn" onclick="translateMessage(this, 'en')">
                        <i class="fas fa-language"></i> EN
                    </button>
                    <button class="msg-action-btn" onclick="regenerate()">
                        <i class="fas fa-redo"></i> Regenerate
                    </button>
                `;
                content.appendChild(actions);
            }

            messageDiv.appendChild(avatar);
            messageDiv.appendChild(content);
            container.appendChild(messageDiv);

            // Scroll to bottom
            container.scrollTop = container.scrollHeight;
        }

        function formatMessage(text) {
            // Convert markdown to HTML
            let formatted = text
                .replace(/```([\s\S]*?)```/g, '<pre><code>$1</code></pre>')
                .replace(/`([^`]+)`/g, '<code>$1</code>')
                .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
                .replace(/\*([^*]+)\*/g, '<em>$1</em>')
                .replace(/\n/g, '<br>');
            
            return formatted;
        }

        function addTypingIndicator() {
            const container = document.getElementById('messagesContainer');
            const typingDiv = document.createElement('div');
            const id = 'typing-' + Date.now();
            typingDiv.id = id;
            typingDiv.className = 'message ai';
            typingDiv.innerHTML = `
                <div class="message-avatar">
                    <i class="fas fa-robot"></i>
                </div>
                <div class="message-content">
                    <div class="typing-indicator">
                        <div class="typing-dot"></div>
                        <div class="typing-dot"></div>
                        <div class="typing-dot"></div>
                    </div>
                </div>
            `;
            container.appendChild(typingDiv);
            container.scrollTop = container.scrollHeight;
            return id;
        }

        function removeTypingIndicator(id) {
            const element = document.getElementById(id);
            if (element) element.remove();
        }

        function copyMessage(button) {
            const messageContent = button.closest('.message-content');
            const text = messageContent.textContent.replace(/Copy\s*ID\s*EN\s*Regenerate/g, '').replace(/Copy\s*Regenerate/g, '').trim();
            
            navigator.clipboard.writeText(text).then(() => {
                showToast('Copied to clipboard!', 'success');
            }).catch(() => {
                showToast('Failed to copy', 'error');
            });
        }

        async function translateMessage(button, targetLang) {
            const messageContent = button.closest('.message-content');
            const messageDiv = button.closest('.message');
            
            // Find the text div (not attachments or actions)
            const textDivs = Array.from(messageContent.children).filter(child => 
                !child.classList.contains('message-attachments') && 
                !child.classList.contains('message-actions')
            );
            
            if (textDivs.length === 0) return;
            
            const textDiv = textDivs[0];
            const originalText = textDiv.textContent;
            
            // Show loading state
            const originalHTML = textDiv.innerHTML;
            textDiv.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Translating...';
            button.disabled = true;
            
            try {
                const langPrompt = targetLang === 'id' 
                    ? `Translate the following text to Indonesian (Bahasa Indonesia). Only return the translation, nothing else:\n\n${originalText}`
                    : `Translate the following text to English. Only return the translation, nothing else:\n\n${originalText}`;
                
                const response = await fetch('/generate', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ prompt: langPrompt })
                });

                const data = await response.json();
                
                if (data.error) {
                    textDiv.innerHTML = originalHTML;
                    showToast('Translation failed', 'error');
                } else {
                    // Update with translated text
                    textDiv.innerHTML = formatMessage(data.result);
                    
                    // Update in chat history
                    const msgIndex = Array.from(messageDiv.parentElement.children)
                        .filter(el => el.classList.contains('message'))
                        .indexOf(messageDiv);
                    
                    if (chatHistory[msgIndex]) {
                        chatHistory[msgIndex].text = data.result;
                        chatHistory[msgIndex].originalText = chatHistory[msgIndex].originalText || originalText;
                        updateCurrentChat();
                    }
                    
                    showToast(`Translated to ${targetLang === 'id' ? 'Indonesian' : 'English'}`, 'success');
                }
            } catch (error) {
                textDiv.innerHTML = originalHTML;
                showToast('Translation error', 'error');
            }
            
            button.disabled = false;
        }

        function regenerate() {
            if (chatHistory.length >= 2) {
                const lastUserMessage = chatHistory[chatHistory.length - 2].text;
                document.getElementById('messageInput').value = lastUserMessage;
                sendMessage();
            }
        }

        function showConfirmModal(title, subtitle, body, onConfirm, type = 'danger') {
            const modal = document.getElementById('confirmModal');
            const icon = document.getElementById('modalIcon');
            const confirmBtn = document.getElementById('modalConfirmBtn');
            
            document.getElementById('modalTitle').textContent = title;
            document.getElementById('modalSubtitle').textContent = subtitle;
            document.getElementById('modalBody').textContent = body;
            
            // Set icon type
            icon.className = `modal-icon ${type === 'warning' ? 'warning' : type === 'info' ? 'info' : ''}`;
            icon.innerHTML = type === 'warning' 
                ? '<i class="fas fa-exclamation-triangle"></i>'
                : type === 'info'
                ? '<i class="fas fa-info-circle"></i>'
                : '<i class="fas fa-trash-alt"></i>';
            
            // Set button style
            if (type === 'warning') {
                confirmBtn.className = 'modal-btn modal-btn-primary';
            } else {
                confirmBtn.className = 'modal-btn modal-btn-confirm';
            }
            
            pendingModalAction = onConfirm;
            modal.classList.add('show');
        }

        function closeModal() {
            const modal = document.getElementById('confirmModal');
            modal.classList.remove('show');
            pendingModalAction = null;
            
            // Reset modal to default state
            const confirmBtn = document.getElementById('modalConfirmBtn');
            const cancelBtn = modal.querySelector('.modal-btn-cancel');
            confirmBtn.style.display = '';
            cancelBtn.textContent = 'Cancel';
            document.getElementById('modalBody').innerHTML = '';
        }

        function confirmModalAction() {
            if (pendingModalAction) {
                pendingModalAction();
            }
            closeModal();
        }

        // Close modal on outside click
        document.addEventListener('click', (e) => {
            const modal = document.getElementById('confirmModal');
            if (e.target === modal) {
                closeModal();
            }
        });

        // Close modal on ESC key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                closeModal();
                const dropdown = document.getElementById('modeDropdown');
                if (dropdown) dropdown.classList.remove('show');
                const voiceLangDropdown = document.getElementById('voiceLangDropdown');
                if (voiceLangDropdown) voiceLangDropdown.classList.remove('show');
            }
        });

        function showToast(message, type = 'success') {
            const toast = document.getElementById('toast');
            const toastMessage = document.getElementById('toastMessage');
            
            toastMessage.textContent = message;
            toast.style.background = type === 'success' 
                ? 'linear-gradient(135deg, #10b981, #059669)' 
                : 'linear-gradient(135deg, #ef4444, #dc2626)';
            toast.classList.add('show');
            
            setTimeout(() => {
                toast.classList.remove('show');
            }, 3000);
        }