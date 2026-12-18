document.addEventListener('DOMContentLoaded', () => {
    const dropdownElement = document.getElementById('dropdown');
    if (dropdownElement) {
        const observer = new MutationObserver((mutationsList) => {
            for (let mutation of mutationsList) {
                if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
                    const editBox = document.getElementById('edit_box_pergunta');
                    if (editBox && dropdownElement.style.display !== 'none') {
                        const inputValue = editBox.value.trim().toLowerCase();
                        if (inputValue !== '') {
                            const items = dropdownElement.querySelectorAll('div');
                            for (let i = 0; i < items.length; i++) {
                                if (items[i].textContent.trim().toLowerCase() === inputValue) {
                                    items[i].click();
                                    break;
                                }
                            }
                        }
                    }
                }
            }
        });
        observer.observe(dropdownElement, { childList: true });
    }

    const frasesElement = document.getElementById('frases');
    if (frasesElement) {
        const frasesObserver = new MutationObserver((mutationsList) => {
            for (let mutation of mutationsList) {
                if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
                    const botoesLaranja = frasesElement.querySelectorAll('.chip_frase');
                    if (botoesLaranja.length === 1) {
                        const radio = botoesLaranja[0].querySelector('input[type="radio"]');
                        if (radio) {
                            const onclickStr = radio.getAttribute('onclick');
                            if (onclickStr && (onclickStr.includes('"quantidade"') || onclickStr.includes("'quantidade'"))) {
                                if (!botoesLaranja[0].dataset.autoClicked) {
                                    botoesLaranja[0].dataset.autoClicked = "true";
                                    botoesLaranja[0].click();
                                }
                            }
                        }
                    }
                }
            }
        });
        frasesObserver.observe(frasesElement, { childList: true });
    }
});
