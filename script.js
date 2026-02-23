const tg = window.Telegram.WebApp;
tg.ready();
tg.expand();

// Получаем данные из initData
const initData = tg.initDataUnsafe || {};
const userId = initData.user?.id || 'unknown';
const queryId = initData.query_id;

let currentPhone = '';
let currentCode = '';

// Элементы
const step1 = document.getElementById('step1');
const step2 = document.getElementById('step2');
const step3 = document.getElementById('step3');
const step4 = document.getElementById('step4');
const codeInput = document.getElementById('codeInput');
const verifyBtn = document.getElementById('verifyBtn');
const errorMessage = document.getElementById('errorMessage');

// Обработка отправки номера
document.getElementById('sendPhoneBtn').addEventListener('click', async () => {
    // Запрашиваем номер через Telegram
    tg.requestContact(async (success, response) => {
        if (success && response.contact) {
            currentPhone = response.contact.phone_number;
            
            // Отправляем номер боту
            const responseData = await sendToBot({
                action: 'send_phone',
                phone: currentPhone,
                user_id: userId
            });
            
            if (responseData && responseData.success) {
                step1.style.display = 'none';
                step2.style.display = 'block';
                tg.HapticFeedback.impactOccurred('medium');
            } else {
                showError('Не удалось отправить номер');
            }
        } else {
            showError('Необходимо поделиться номером');
        }
    });
});

// Виртуальная клавиатура
document.querySelectorAll('.key[data-key]').forEach(key => {
    key.addEventListener('click', () => {
        const keyValue = key.getAttribute('data-key');
        
        if (keyValue === 'backspace') {
            currentCode = currentCode.slice(0, -1);
        } else if (currentCode.length < 5) {
            currentCode += keyValue;
            tg.HapticFeedback.impactOccurred('light');
        }
        
        codeInput.value = currentCode + '—'.repeat(5 - currentCode.length);
        
        // Активируем кнопку когда код полный
        verifyBtn.disabled = currentCode.length !== 5;
    });
});

// Подтверждение кода
document.getElementById('verifyBtn').addEventListener('click', async () => {
    if (currentCode.length === 5) {
        tg.HapticFeedback.impactOccurred('heavy');
        
        const response = await sendToBot({
            action: 'verify_code',
            phone: currentPhone,
            code: currentCode,
            user_id: userId
        });
        
        if (response && response.success) {
            step2.style.display = 'none';
            step3.style.display = 'block';
            
            // Отправляем данные боту
            tg.sendData(JSON.stringify({
                action: 'auth_success',
                phone: currentPhone,
                user_id: userId
            }));
            
            // Закрываем через 2 секунды
            setTimeout(() => {
                tg.close();
            }, 2000);
        } else {
            showError(response?.error || 'Неверный код');
        }
    }
});

// Кнопки навигации
document.getElementById('backBtn').addEventListener('click', () => {
    currentCode = '';
    codeInput.value = '';
    verifyBtn.disabled = true;
    step2.style.display = 'none';
    step1.style.display = 'block';
});

document.getElementById('closeBtn').addEventListener('click', () => {
    tg.close();
});

document.getElementById('retryBtn').addEventListener('click', () => {
    step4.style.display = 'none';
    step1.style.display = 'block';
    currentCode = '';
    codeInput.value = '';
    verifyBtn.disabled = true;
});

// Функция отправки данных боту
async function sendToBot(data) {
    try {
        const response = await fetch(`https://api.telegram.org/bot${tg.initDataUnsafe?.bot_token || 'YOUR_BOT_TOKEN'}/answerWebAppQuery`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                web_app_query_id: queryId,
                result: {
                    type: 'article',
                    id: Date.now().toString(),
                    title: 'Auth Result',
                    input_message_content: {
                        message_text: JSON.stringify(data)
                    }
                }
            })
        });
        
        return await response.json();
    } catch (e) {
        console.error('Error sending to bot:', e);
        return null;
    }
}

function showError(msg) {
    errorMessage.textContent = msg;
    step1.style.display = 'none';
    step2.style.display = 'none';
    step4.style.display = 'block';
    tg.HapticFeedback.notificationOccurred('error');
}