// A SINTAXE DE IMPORT PRECISA ESTAR NO TOPO DO ARQUIVO, FORA DE QUALQUER FUNÇÃO.
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.15.0/firebase-app.js";
import { getFirestore, collection, getDocs } from "https://www.gstatic.com/firebasejs/9.15.0/firebase-firestore.js";

document.addEventListener('DOMContentLoaded', async () => {
    
    // Suas chaves de configuração do Firebase
    const firebaseConfig = {
      apiKey: "AIzaSyADWA_GzVPXiKMXR-YPi0lwVuXZBcaV59Q",
      authDomain: "cardapio-acai-4f997.firebaseapp.com",
      projectId: "cardapio-acai-4f997",
      storageBucket: "cardapio-acai-4f997.appspot.com",
      messagingSenderId: "746182323049",
      appId: "1:746182323049:web:b509973f86879bbcdcebf8",
      measurementId: "G-X1465Q6EFL"
    };

    // Inicializa o Firebase e o Firestore DENTRO do listener
    const app = initializeApp(firebaseConfig);
    const db = getFirestore(app);
    
    const SEU_NUMERO_DE_WHATSAPP = '5519990075515'; 
    
    let allProducts = [];
    let deliveryFees = [];
    let addOns = [];
    let cart = [];
    let customerInfo = { name: '', phone: '' };
    let currentProduct = null;
    let selectedDeliveryFee = 0;

    const productListDiv = document.getElementById('product-list');
    const categoryFiltersDiv = document.getElementById('category-filters');
    const productModal = document.getElementById('product-modal');
    const customerInfoModal = document.getElementById('customer-info-modal');
    const orderSummaryModal = document.getElementById('order-summary-modal');
    const neighborhoodSelect = document.getElementById('neighborhood-select');

    async function fetchFromFirebase(collectionName) {
        try {
            const snapshot = await getDocs(collection(db, collectionName));
            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch (error) {
            console.error(`Erro ao buscar ${collectionName}:`, error);
            return [];
        }
    }

    const saveCart = () => localStorage.setItem('acaiCart', JSON.stringify(cart));
    const loadCart = () => cart = JSON.parse(localStorage.getItem('acaiCart')) || [];
    const saveCustomerInfo = () => localStorage.setItem('acaiCustomerInfo', JSON.stringify(customerInfo));
    const loadCustomerInfo = () => customerInfo = JSON.parse(localStorage.getItem('acaiCustomerInfo')) || { name: '', phone: '' };
    const formatCurrency = (value) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    const validatePhone = (phone) => /^\d{10,11}$/.test(phone.replace(/\D/g, ''));

    function renderCategories() {
        if (!categoryFiltersDiv) return;
        const categories = ['Todas', ...new Set(allProducts.map(p => p.category))];
        categoryFiltersDiv.innerHTML = '';
        categories.forEach(category => {
            const btn = document.createElement('button');
            btn.className = 'category-btn';
            btn.dataset.category = category;
            btn.textContent = category;
            if (category === 'Todas') btn.classList.add('active');
            categoryFiltersDiv.appendChild(btn);
        });
    }

    function renderProducts(category = 'Todas') {
        if (!productListDiv) return;
        productListDiv.innerHTML = '';
        const filteredProducts = category === 'Todas' ? allProducts : allProducts.filter(p => p.category === category);
        filteredProducts.forEach(product => {
            const card = document.createElement('div');
            card.className = 'product-card';
            card.dataset.productId = product.id;
            card.innerHTML = `<img src="${product.image}" alt="${product.name}"><div class="product-info"><h3>${product.name}</h3><p>${product.description}</p><p class="price">${formatCurrency(product.price)}</p></div>`;
            productListDiv.appendChild(card);
        });
    }
    
    function renderNeighborhoods() {
        if (!neighborhoodSelect) return;
        neighborhoodSelect.innerHTML = '<option value="">Selecione o bairro</option>';
        deliveryFees.sort((a, b) => a.neighborhood.localeCompare(b.neighborhood));
        deliveryFees.forEach(item => {
            const option = document.createElement('option');
            option.value = item.fee;
            option.textContent = `${item.neighborhood} - ${formatCurrency(item.fee)}`;
            neighborhoodSelect.appendChild(option);
        });
    }

    function openProductModal(product) {
        currentProduct = { ...product, quantity: 1, selectedAddOns: [] };
        document.getElementById('modal-product-name').textContent = product.name;
        document.getElementById('modal-product-description').textContent = product.description;
        document.getElementById('modal-product-image').src = product.image;
        const addOnsListDiv = document.getElementById('add-ons-list');
        addOnsListDiv.innerHTML = '';
        const availableAddOns = product.availableAddOnIds ? addOns.filter(addon => product.availableAddOnIds.includes(addon.id)) : [];
        if (availableAddOns.length > 0) {
            availableAddOns.sort((a,b) => a.name.localeCompare(b.name));
            availableAddOns.forEach(addOn => {
                const addOnItem = document.createElement('div');
                addOnItem.className = 'add-on-item';
                addOnItem.innerHTML = `<label><input type="checkbox" data-id="${addOn.id}" data-price="${addOn.price}" data-name="${addOn.name}"><span>${addOn.name}</span></label><span class="add-on-price">+ ${formatCurrency(addOn.price)}</span>`;
                addOnsListDiv.appendChild(addOnItem);
            });
        } else {
            addOnsListDiv.innerHTML = '<p>Este produto não possui adicionais.</p>';
        }
        updateModalUI();
        productModal.style.display = 'block';
    }

    function updateModalItemTotal() {
        if (!currentProduct) return;
        const selectedAddOnsCheckboxes = document.querySelectorAll('#add-ons-list input[type="checkbox"]:checked');
        currentProduct.selectedAddOns = Array.from(selectedAddOnsCheckboxes).map(cb => ({ id: cb.dataset.id, name: cb.dataset.name, price: parseFloat(cb.dataset.price) }));
        const addOnsTotal = currentProduct.selectedAddOns.reduce((sum, addOn) => sum + addOn.price, 0);
        const total = (currentProduct.price + addOnsTotal) * currentProduct.quantity;
        document.getElementById('modal-item-current-total').textContent = formatCurrency(total);
    }
    
    function updateModalUI() {
        if (!currentProduct) return;
        document.getElementById('modal-quantity').textContent = currentProduct.quantity;
        updateModalItemTotal();
    }

    function handleAddToCart() {
        if (!customerInfo.name || !customerInfo.phone) {
            document.getElementById('popup-customer-name').value = customerInfo.name;
            document.getElementById('popup-customer-phone').value = customerInfo.phone;
            customerInfoModal.style.display = 'block';
        } else {
            addItemToCart();
        }
    }

    function addItemToCart() {
        const existingItemIndex = cart.findIndex(item => item.id === currentProduct.id && JSON.stringify(item.selectedAddOns.map(a => a.id).sort()) === JSON.stringify(currentProduct.selectedAddOns.map(a => a.id).sort()));
        if (existingItemIndex > -1) {
            cart[existingItemIndex].quantity += currentProduct.quantity;
        } else {
            cart.push(currentProduct);
        }
        saveCart();
        updateCartUI();
        productModal.style.display = 'none';
    }
    
    function updateCartUI() {
        const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
        const cartSubtotal = cart.reduce((sum, item) => {
            const addOnsTotal = (item.selectedAddOns || []).reduce((s, ao) => s + ao.price, 0);
            return sum + (item.price + addOnsTotal) * item.quantity;
        }, 0);
        const totalWithFee = cartCount > 0 ? cartSubtotal + selectedDeliveryFee : 0;
        document.querySelector('.cart-count').textContent = cartCount;
        document.getElementById('mobile-cart-count').textContent = cartCount;
        document.getElementById('mobile-cart-total').textContent = formatCurrency(totalWithFee);
        document.getElementById('mobile-cart-bar').classList.toggle('hidden', cartCount === 0);
    }

    function openOrderSummaryModal() {
        renderOrderSummary();
        orderSummaryModal.style.display = 'block';
    }
    
    // ===== INÍCIO DA CORREÇÃO =====
    function renderOrderSummary() {
        const itemsSummaryDiv = document.getElementById('order-items-summary');
        const emptyCartMessage = document.getElementById('empty-cart-message-summary');

        // Adiciona uma verificação para garantir que os elementos existem antes de usá-los
        if (!itemsSummaryDiv || !emptyCartMessage) {
            console.error("Elementos do modal de resumo não foram encontrados!");
            return;
        }

        if (!cart || cart.length === 0) {
            itemsSummaryDiv.innerHTML = '';
            emptyCartMessage.style.display = 'block';
        } else {
            emptyCartMessage.style.display = 'none';
            itemsSummaryDiv.innerHTML = '';
            cart.forEach(item => {
                const addOnsTotal = (item.selectedAddOns || []).reduce((s, ao) => s + (ao.price || 0), 0);
                const itemTotal = (item.price + addOnsTotal) * item.quantity;
                const itemDiv = document.createElement('div');
                itemDiv.className = 'order-item-summary';
                const addOnsListHTML = (item.selectedAddOns && item.selectedAddOns.length > 0) ? `<ul>${item.selectedAddOns.map(ao => `<li>+ ${ao.name || ''}</li>`).join('')}</ul>` : '';
                itemDiv.innerHTML = `<div class="order-item-summary-details"><strong>${item.quantity}x ${item.name || ''}</strong>${addOnsListHTML}</div><span>${formatCurrency(itemTotal)}</span>`;
                itemsSummaryDiv.appendChild(itemDiv);
            });
        }
        updateOrderTotals();
    }
    // ===== FIM DA CORREÇÃO =====
    
    function updateOrderTotals() {
        const subtotal = cart.reduce((sum, item) => {
            const addOnsTotal = (item.selectedAddOns || []).reduce((s, ao) => s + (ao.price || 0), 0);
            return sum + (item.price + addOnsTotal) * item.quantity;
        }, 0);
        selectedDeliveryFee = parseFloat(neighborhoodSelect.value) || 0;
        const total = subtotal + selectedDeliveryFee;
        document.getElementById('summary-subtotal').textContent = formatCurrency(subtotal);
        document.getElementById('summary-delivery-fee').textContent = formatCurrency(selectedDeliveryFee);
        document.getElementById('summary-total-order-value').textContent = formatCurrency(total);
        document.getElementById('finish-order-btn').disabled = cart.length === 0 || !neighborhoodSelect.value;
    }

    function finalizeOrder() {
        if (!validatePhone(customerInfo.phone)) {
            alert('Por favor, verifique seu número de telefone.');
            return;
        }
        const selectedPaymentMethod = document.querySelector('input[name="payment"]:checked').value;
        const selectedNeighborhood = neighborhoodSelect.options[neighborhoodSelect.selectedIndex].text.split(' - ')[0];
        let message = `*📦 Novo Pedido - Açaí do Mirante*\n\n*Cliente:* ${customerInfo.name}\n*Telefone:* ${customerInfo.phone}\n\n*--- ITENS DO PEDIDO ---*\n`;
        let subtotal = 0;
        cart.forEach(item => {
            const addOnsTotal = (item.selectedAddOns || []).reduce((s, ao) => s + ao.price, 0);
            const itemTotal = (item.price + addOnsTotal) * item.quantity;
            subtotal += itemTotal;
            message += `*${item.quantity}x ${item.name}*\n`;
            if (item.selectedAddOns && item.selectedAddOns.length > 0) {
                message += `  *Adicionais:* ${item.selectedAddOns.map(ao => ao.name).join(', ')}\n`;
            }
            message += `  *Subtotal item:* ${formatCurrency(itemTotal)}\n\n`;
        });
        const totalGeral = subtotal + selectedDeliveryFee;
        message += `*--- RESUMO ---*\n*Subtotal:* ${formatCurrency(subtotal)}\n*Bairro:* ${selectedNeighborhood}\n*Taxa de Entrega:* ${formatCurrency(selectedDeliveryFee)}\n*Forma de Pagamento:* ${selectedPaymentMethod}\n*TOTAL GERAL: ${formatCurrency(totalGeral)}*`;
        const encodedMessage = encodeURIComponent(message);
        window.open(`https://wa.me/${SEU_NUMERO_DE_WHATSAPP}?text=${encodedMessage}`, '_blank');
        alert("Seu pedido foi encaminhado para o WhatsApp! O carrinho foi limpo para um novo pedido.");
        
        cart = [];
        customerInfo = { name: '', phone: '' };
        saveCart();
        saveCustomerInfo();
        updateCartUI();
        renderOrderSummary(); // Chama a versão segura da função
    }
    
    // --- CENTRAL DE EVENTOS (EVENT DELEGATION) ---
    document.addEventListener('click', (e) => {
        const target = e.target;
        
        if (target.matches('.category-btn')) {
            document.querySelector('.category-btn.active')?.classList.remove('active');
            target.classList.add('active');
            renderProducts(target.dataset.category);
        }

        const productCard = target.closest('.product-card');
        if (productCard) {
            const productId = productCard.dataset.productId;
            const product = allProducts.find(p => p.id === productId);
            if (product) openProductModal(product);
        }

        if (target.matches('.close-button')) {
            target.closest('.modal').style.display = 'none';
        }

        if (target.matches('.quantity-btn')) {
            if (!currentProduct) return;
            const action = target.dataset.action;
            if (action === 'increment') {
                currentProduct.quantity++;
            } else if (action === 'decrement' && currentProduct.quantity > 1) {
                currentProduct.quantity--;
            }
            updateModalUI();
        }

        if (target.matches('#add-to-cart-btn')) {
            handleAddToCart();
        }
        
        if (target.matches('#save-customer-info-btn')) {
            const name = document.getElementById('popup-customer-name').value.trim();
            const phone = document.getElementById('popup-customer-phone').value.trim();
            if(name && validatePhone(phone)) {
                customerInfo = { name, phone };
                saveCustomerInfo();
                customerInfoModal.style.display = 'none';
                addItemToCart();
            } else {
                alert('Por favor, preencha um nome e um telefone válido (10 ou 11 dígitos).');
            }
        }

        if (target.matches('#view-order-btn') || target.closest('.cart-icon')) {
            openOrderSummaryModal();
        }

        if (target.matches('#finish-order-btn')) {
            finalizeOrder();
        }
    });
    
    if (neighborhoodSelect) {
        neighborhoodSelect.addEventListener('change', updateOrderTotals);
    }
    
    if (productModal) {
        productModal.addEventListener('change', (e) => {
            if(e.target.matches('#add-ons-list input[type="checkbox"]')) {
                updateModalItemTotal();
            }
        });
    }

    // --- FUNÇÃO DE INICIALIZAÇÃO ---
    async function init() {
        loadCart();
        loadCustomerInfo();
        [allProducts, deliveryFees, addOns] = await Promise.all([
            fetchFromFirebase('products'),
            fetchFromFirebase('deliveryFees'),
            fetchFromFirebase('addOns')
        ]);
        renderCategories();
        renderProducts();
        renderNeighborhoods();
        updateCartUI();
    }

    // Chama a inicialização
    init();
});
