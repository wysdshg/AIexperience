const BACKEND_URL = 'http://localhost:5000';

function togglePassword(inputId) {
    const input = document.getElementById(inputId);
    input.type = input.type === 'password' ? 'text' : 'password';
}

function initTabs() {
    const tabBtns = document.querySelectorAll('.tab-btn');
    const formContents = document.querySelectorAll('.form-content');

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const tab = btn.getAttribute('data-tab');

            tabBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            formContents.forEach(content => content.classList.remove('active'));
            document.getElementById(`${tab}-form`).classList.add('active');

            clearMessage();
        });
    });
}

function showMessage(message, type) {
    const messageArea = document.getElementById('message-area');
    messageArea.innerHTML = `<div class="${type}-message">${message}</div>`;
}

function clearMessage() {
    const messageArea = document.getElementById('message-area');
    messageArea.innerHTML = '';
}

async function handleLogin() {
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;

    if (!username || !password) {
        showMessage('请输入用户名和密码', 'error');
        return;
    }

    try {
        const response = await fetch(`${BACKEND_URL}/api/auth/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, password })
        });

        const result = await response.json();

        if (result.success) {
            localStorage.setItem('token', result.token);
            localStorage.setItem('user', JSON.stringify(result.user));
            showMessage('登录成功，正在跳转...', 'success');
            setTimeout(() => {
                window.location.href = '/';
            }, 1000);
        } else {
            showMessage(result.error || '登录失败', 'error');
        }
    } catch (error) {
        showMessage('请求失败: ' + error.message, 'error');
    }
}

async function handleRegister() {
    const username = document.getElementById('register-username').value.trim();
    const email = document.getElementById('register-email').value.trim();
    const password = document.getElementById('register-password').value;
    const confirmPassword = document.getElementById('register-confirm').value;
    const agreeTerms = document.getElementById('agree-terms').checked;

    if (!username || !email || !password || !confirmPassword) {
        showMessage('请填写所有必填字段', 'error');
        return;
    }

    if (!agreeTerms) {
        showMessage('请阅读并同意服务条款和隐私政策', 'error');
        return;
    }

    if (password !== confirmPassword) {
        showMessage('两次输入的密码不一致', 'error');
        return;
    }

    try {
        const response = await fetch(`${BACKEND_URL}/api/auth/register`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, email, password })
        });

        const result = await response.json();

        if (result.success) {
            localStorage.setItem('token', result.token);
            localStorage.setItem('user', JSON.stringify(result.user));
            showMessage('注册成功，正在跳转...', 'success');
            setTimeout(() => {
                window.location.href = '/';
            }, 1000);
        } else {
            showMessage(result.error || '注册失败', 'error');
        }
    } catch (error) {
        showMessage('请求失败: ' + error.message, 'error');
    }
}

async function handleGuest() {
    try {
        const response = await fetch(`${BACKEND_URL}/api/auth/guest`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({})
        });

        const result = await response.json();

        if (result.success) {
            localStorage.setItem('token', result.token);
            localStorage.setItem('user', JSON.stringify(result.user));
            showMessage('游客登录成功，正在跳转...', 'success');
            setTimeout(() => {
                window.location.href = '/';
            }, 1000);
        } else {
            showMessage(result.error || '游客登录失败', 'error');
        }
    } catch (error) {
        showMessage('请求失败: ' + error.message, 'error');
    }
}

function toggleLoginPanel() {
    const loginRight = document.getElementById('login-right');
    const loginLeft = document.querySelector('.login-left');
    const enterBtn = document.getElementById('enter-btn');
    
    if (loginRight.classList.contains('visible')) {
        loginRight.classList.remove('visible');
        loginLeft.classList.remove('slided');
        enterBtn.textContent = '开始体验';
    } else {
        loginRight.classList.add('visible');
        loginLeft.classList.add('slided');
        enterBtn.textContent = '收起';
    }
}

document.addEventListener('DOMContentLoaded', () => {
    initTabs();

    document.getElementById('enter-btn').addEventListener('click', toggleLoginPanel);
    document.getElementById('login-btn').addEventListener('click', handleLogin);
    document.getElementById('register-btn').addEventListener('click', handleRegister);
    document.getElementById('guest-btn').addEventListener('click', handleGuest);

    document.getElementById('login-username').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleLogin();
    });
    document.getElementById('login-password').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleLogin();
    });
    document.getElementById('register-confirm').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleRegister();
    });
});