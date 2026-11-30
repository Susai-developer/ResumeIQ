const API_URL = "http://127.0.0.1:5000/api/auth";

// SIGN UP
const signupForm = document.getElementById("signupForm");

if (signupForm) {
    signupForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const full_name = document.getElementById("fullName").value.trim();
        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;
        const confirmPassword = document.getElementById("confirmPassword").value;
        const message = document.getElementById("signupMessage");

        if (password !== confirmPassword) {
            message.textContent = "Passwords do not match.";
            message.style.color = "red";
            return;
        }

        try {
            const response = await fetch(`${API_URL}/signup`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "include",
                body: JSON.stringify({
                    full_name: full_name,
                    email: email,
                    password: password
                })
            });

            const result = await response.json();

            message.textContent = result.message;
            message.style.color = response.ok ? "green" : "red";

            if (response.ok) {
                signupForm.reset();

                setTimeout(() => {
                    window.location.href = "login.html";
                }, 1500);
            }

        } catch (error) {
            message.textContent = "Cannot connect to server. Please try again.";
            message.style.color = "red";
            console.error(error);
        }
    });
}


// LOGIN
const loginForm = document.getElementById("loginForm");

if (loginForm) {
    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;
        const message = document.getElementById("loginMessage");

        try {
            const response = await fetch(`${API_URL}/login`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "include",
                body: JSON.stringify({
                    email: email,
                    password: password
                })
            });

            const result = await response.json();

            message.textContent = result.message;
            message.style.color = response.ok ? "green" : "red";

            if (response.ok) {
                setTimeout(() => {
                    window.location.href = "dashboard.html";
                }, 1000);
            }

        } catch (error) {
            message.textContent = "Cannot connect to server. Please try again.";
            message.style.color = "red";
            console.error(error);
        }
    });
}