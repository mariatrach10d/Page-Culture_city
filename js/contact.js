class ContactManager {
    constructor() {
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.setupCharacterCount();

        if (typeof AOS !== 'undefined') {
            AOS.init();
        }
    }

    setupEventListeners() {
        const form = document.getElementById('contactForm');

        form.addEventListener('submit', (event) => {
            this.handleFormSubmit(event);
        });

        form.querySelectorAll('input, select, textarea').forEach(input => {
            input.addEventListener('input', () => {
                this.validateField(input);
            });
        });
    }

    setupCharacterCount() {
        const messageInput = document.getElementById('message');
        const charCount = document.getElementById('charCount');

        messageInput.addEventListener('input', () => {
            const remaining = 1000 - messageInput.value.length;
            charCount.textContent = remaining;

            if (remaining < 0) {
                charCount.classList.add('text-danger');
                messageInput.classList.add('is-invalid');
            } else {
                charCount.classList.remove('text-danger');
                if (messageInput.classList.contains('is-invalid')) {
                    messageInput.classList.remove('is-invalid');
                }
            }
        });
    }

    validateField(field) {
        const value = field.value.trim();
        let isValid = true;

        switch (field.id) {
            case 'firstName':
            case 'lastName':
                isValid = value.length >= 2;
                break;
            case 'email':
                isValid = this.isValidEmail(value);
                break;
            case 'subject':
                isValid = value !== '';
                break;
            case 'message':
                isValid = value.length >= 10 && value.length <= 1000;
                break;
            case 'consent':
                isValid = field.checked;
                break;
        }

        if (isValid) {
            field.classList.remove('is-invalid');
            field.classList.add('is-valid');
        } else {
            field.classList.remove('is-valid');
            if (value !== '') {
                field.classList.add('is-invalid');
            }
        }

        return isValid;
    }

    isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    handleFormSubmit(event) {
        event.preventDefault();
        event.stopPropagation();

        const form = event.target;
        const formData = new FormData(form);
        const allFieldsValid = this.validateAllFields();

        if (allFieldsValid) {
            this.submitForm(formData);
        } else {
            form.classList.add('was-validated');
            this.showNotification('Prosím opravte chyby vo formulári.', 'danger');
        }
    }

    validateAllFields() {
        const form = document.getElementById('contactForm');
        const fields = form.querySelectorAll('input, select, textarea');
        let allValid = true;

        fields.forEach(field => {
            if (field.hasAttribute('required')) {
                if (!this.validateField(field)) {
                    allValid = false;
                }
            }
        });

        return allValid;
    }

    submitForm(formData) {
        const formDataObj = {
            firstName: document.getElementById('firstName').value,
            lastName: document.getElementById('lastName').value,
            email: document.getElementById('email').value,
            subject: document.getElementById('subject').value,
            message: document.getElementById('message').value,
            newsletter: document.getElementById('newsletter').checked,
            timestamp: new Date().toISOString()
        };

        const submissions = JSON.parse(localStorage.getItem('contactSubmissions') || '[]');
        submissions.push(formDataObj);
        localStorage.setItem('contactSubmissions', JSON.stringify(submissions));

        this.showSuccessMessage();

        document.getElementById('contactForm').reset();
        document.getElementById('contactForm').classList.remove('was-validated');

        document.querySelectorAll('.is-valid, .is-invalid').forEach(el => {
            el.classList.remove('is-valid', 'is-invalid');
        });

        document.getElementById('charCount').textContent = '1000';
    }

    showSuccessMessage() {
        const toast = document.createElement('div');
        toast.className = 'position-fixed bottom-0 end-0 p-3';
        toast.style.zIndex = '9999';
        toast.innerHTML = `
            <div class="toast show" role="alert">
                <div class="toast-header bg-success text-white">
                    <i class="fas fa-check-circle me-2"></i>
                    <strong class="me-auto">Úspešné odoslanie</strong>
                    <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast"></button>
                </div>
                <div class="toast-body">
                    Ďakujeme za vašu správu! Ozveme sa vám čoskoro.
                </div>
            </div>
        `;

        document.body.appendChild(toast);

        setTimeout(() => {
            if (toast.parentNode) {
                document.body.removeChild(toast);
            }
        }, 5000);

        toast.querySelector('.btn-close').addEventListener('click', () => {
            document.body.removeChild(toast);
        });
    }

    showNotification(message, type) {
        const notification = document.createElement('div');
        notification.className = `custom-notification alert alert-${type} position-fixed`;
        notification.style.cssText = `
            top: 20px; 
            right: 20px; 
            z-index: 9999; 
            min-width: 300px;
            animation: slideIn 0.3s ease-out;
        `;
        notification.innerHTML = `
            <div class="d-flex align-items-center">
                <i class="fas fa-${type === 'success' ? 'check' : 'exclamation'}-circle me-2"></i>
                <span>${message}</span>
            </div>
        `;
        document.body.appendChild(notification);
        setTimeout(() => {
            if (notification.parentNode) {
                document.body.removeChild(notification);
            }
        }, 3000);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new ContactManager();
});