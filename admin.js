let adminSupabase = null;

let products = [];

let editingProduct = null;

let selectedImageFile = null;
let productPreviewUrl = null;
let promotionPreviewUrl = null;

let promotions = [];
let testimonials = [];

let editingPromotion = null;
let editingTestimonial = null;

let selectedPromotionImage = null;


/* INITIALISE SUPABASE */

function initialiseAdminSupabase() {

    if (!window.supabase) {
        throw new Error("Supabase library could not be loaded.");
    }

    adminSupabase = window.supabase.createClient(
        UPLIFT_CONFIG.supabaseUrl,
        UPLIFT_CONFIG.supabaseAnonKey
    );

}


/* ELEMENT HELPERS */

function getElement(id) {
    return document.getElementById(id);
}


function showMessage(element, message, isError = false) {

    element.textContent = message;

    element.classList.toggle("error", isError);

}


/* HTML ESCAPING */

function escapeHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g, character => {

        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return entities[character];

    });

}


/* PRICE FORMATTING */

function formatPrice(price, currency = "NGN") {

    if (price === null || price === undefined || price === "") {
        return "Price on request";
    }

    const amount = Number(price);

    if (!Number.isFinite(amount)) {
        return "Price on request";
    }

    const supportedCurrencies = [
        "NGN",
        "USD",
        "GHS",
        "KES",
        "ZAR"
    ];

    const safeCurrency = supportedCurrencies.includes(currency)
        ? currency
        : "NGN";

    return new Intl.NumberFormat("en-NG", {
        style: "currency",
        currency: safeCurrency,
        maximumFractionDigits: 2
    }).format(amount);

}

async function verifyAdmin(user) {

    if (!user) {
        return false;
    }

    const { data, error } = await adminSupabase
        .from("admin_users")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();

    if (error) {
        console.error("Admin verification error:", error);
        return false;
    }

    return Boolean(data);

}


async function showAuthenticatedDashboard(user) {

    const isAdmin = await verifyAdmin(user);

    if (!isAdmin) {

        await adminSupabase.auth.signOut();

        getElement("dashboardScreen").classList.add("hidden");
        getElement("loginScreen").classList.remove("hidden");

        showMessage(
            getElement("loginMessage"),
            "This account is not authorised to access the admin dashboard.",
            true
        );

        return;

    }

    getElement("loginScreen").classList.add("hidden");
    getElement("dashboardScreen").classList.remove("hidden");

    await Promise.all([
    loadProducts(),
    loadPromotions(),
    loadTestimonials()
]);

}


async function handleLogin(event) {

    event.preventDefault();

    const button = getElement("loginButton");

    const message = getElement("loginMessage");

    const email = getElement("loginEmail").value.trim();

    const password = getElement("loginPassword").value;

    button.disabled = true;

    button.textContent = "Signing in...";

    showMessage(message, "");

    try {

        const { data, error } = await adminSupabase.auth.signInWithPassword({
            email,
            password
        });

        if (error) {
            throw error;
        }

        await showAuthenticatedDashboard(data.user);

    } catch (error) {

        console.error(error);

        showMessage(
            message,
            error.message || "Unable to sign in. Please try again.",
            true
        );

    } finally {

        button.disabled = false;

        button.textContent = "Sign In";

    }

}


async function handleLogout() {

    const { error } = await adminSupabase.auth.signOut();

    if (error) {
        alert("Unable to sign out. Please try again.");
        return;
    }

    products = [];

    getElement("dashboardScreen").classList.add("hidden");
    getElement("loginScreen").classList.remove("hidden");

    getElement("loginPassword").value = "";

    showMessage(getElement("loginMessage"), "You have signed out successfully.");

}


/* LOAD PRODUCTS */

async function loadProducts() {

    const container = getElement("productList");

    container.innerHTML = `
        <div class="admin-loading">Loading products...</div>
    `;

    try {

        const { data, error } = await adminSupabase
            .from("products")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) {
            throw error;
        }

        products = data || [];

        updateStatistics();

        renderAdminProducts();

    } catch (error) {

        console.error("Product loading error:", error);

        container.innerHTML = `
            <div class="admin-empty">
                Unable to load products. Please refresh and try again.
            </div>
        `;

    }

}


/* DASHBOARD STATISTICS */

function updateStatistics() {

    getElement("totalProducts").textContent = products.length;

    getElement("activeProducts").textContent =
        products.filter(product => product.is_active).length;

    getElement("outOfStockProducts").textContent =
        products.filter(product => product.availability === "out_of_stock").length;

    getElement("preorderProducts").textContent =
        products.filter(product => product.availability === "preorder").length;

}


/* PRODUCT CATEGORY LABEL */

function getCategoryLabel(category) {

    const labels = {
        corporate: "Corporate Wear",
        casual: "Casual Wear",
        girls: "Girls' Fashion",
        kitchen: "Kitchen"
    };

    return labels[category] || category;

}


/* RENDER ADMIN PRODUCTS */

function renderAdminProducts() {

    const container = getElement("productList");

    const search = getElement("productSearch").value.toLowerCase().trim();

    const category = getElement("categoryFilter").value;

    const visibility = getElement("visibilityFilter").value;

    let filtered = products.filter(product => {

        const matchesSearch =
            product.name.toLowerCase().includes(search);

        const matchesCategory =
            category === "all" || product.category === category;

        const matchesVisibility =
            visibility === "all" ||
            (visibility === "active" && product.is_active) ||
            (visibility === "hidden" && !product.is_active);

        return matchesSearch && matchesCategory && matchesVisibility;

    });


    if (!filtered.length) {

        container.innerHTML = `
            <div class="admin-empty">
                No matching products found.
            </div>
        `;

        return;

    }


    container.innerHTML = filtered.map(product => {

        const image = product.image_url
            ? `
                <img
                    src="${escapeHTML(product.image_url)}"
                    alt="${escapeHTML(product.name)}"
                >
            `
            : `<div class="admin-product-image-placeholder">U</div>`;

        const visibilityBadge = product.is_active
            ? `<span class="badge">Published</span>`
            : `<span class="badge hidden-badge">Hidden</span>`;

        const availabilityBadge = escapeHTML(
            product.availability.replaceAll("_", " ")
        );

        const price = product.price !== null
            ? formatPrice(product.price, product.currency)
            : "Price on request";

        return `
            <article class="admin-product-card">

                <div class="admin-product-image">
                    ${image}
                </div>

                <div class="admin-product-details">

                    <h3>${escapeHTML(product.name)}</h3>

                    <p>${escapeHTML(getCategoryLabel(product.category))}</p>

                    <div class="admin-product-price">
                        ${escapeHTML(price)}
                    </div>

                    <div class="product-badges">

                        ${visibilityBadge}

                        <span class="badge">
                            ${availabilityBadge}
                        </span>

                    </div>

                </div>

                <div class="admin-product-actions">

                    <button
                        class="action-button"
                        data-action="edit"
                        data-id="${product.id}"
                    >
                        Edit
                    </button>

                    <button
                        class="action-button delete"
                        data-action="delete"
                        data-id="${product.id}"
                    >
                        Delete
                    </button>

                </div>

            </article>
        `;

    }).join("");

}


/* OPEN PRODUCT FORM */

function openProductModal(product = null) {

    editingProduct = product;

    selectedImageFile = null;

    getElement("productForm").reset();

    getElement("productId").value = "";

    getElement("imagePreview").innerHTML = "";

    getElement("imagePreview").classList.add("hidden");

    getElement("formMessage").textContent = "";

    if (product) {

        getElement("modalTitle").textContent = "Edit Product";

        getElement("productId").value = product.id;

        getElement("productName").value = product.name;

        getElement("productDescription").value =
            product.description || "";

        getElement("productCategory").value = product.category;

        getElement("productPrice").value =
            product.price ?? "";

        getElement("productCurrency").value =
            product.currency || "NGN";

        getElement("productAvailability").value =
            product.availability;

        getElement("productSizes").value =
            (product.sizes || []).join(", ");

        getElement("productActive").checked =
            product.is_active;

        if (product.image_url) {

            getElement("imagePreview").innerHTML = `
                <img
                    src="${escapeHTML(product.image_url)}"
                    alt="Current product image"
                >
            `;

            getElement("imagePreview").classList.remove("hidden");

        }

    } else {

        getElement("modalTitle").textContent = "Add New Product";

        getElement("productCurrency").value = "NGN";

        getElement("productActive").checked = true;

    }

    getElement("productModal").classList.remove("hidden");

    document.body.style.overflow = "hidden";

}


/* CLOSE PRODUCT FORM */

function closeProductModal() {

    getElement("productModal").classList.add("hidden");

    document.body.style.overflow = "";

    editingProduct = null;

    selectedImageFile = null;

    if (productPreviewUrl) {

    URL.revokeObjectURL(productPreviewUrl);

    productPreviewUrl = null;

    }
}

/* IMAGE SELECTION */
function handleImageSelection(event) {

    const file = event.target.files[0];

    selectedImageFile = null;

    if (productPreviewUrl) {
        URL.revokeObjectURL(productPreviewUrl);
        productPreviewUrl = null;
    }

    if (!file) {

        if (editingProduct && editingProduct.image_url) {

            getElement("imagePreview").innerHTML = `
                <img
                    src="${escapeHTML(editingProduct.image_url)}"
                    alt="Current product image"
                >
            `;

            getElement("imagePreview").classList.remove("hidden");

        } else {

            getElement("imagePreview").innerHTML = "";
            getElement("imagePreview").classList.add("hidden");

        }

        return;

    }

    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    if (!allowedTypes.includes(file.type)) {

        event.target.value = "";

        alert("Please select a JPG, PNG or WebP image.");

        return;

    }

    if (file.size > 5 * 1024 * 1024) {

        event.target.value = "";

        alert("Image size must not exceed 5 MB.");

        return;

    }

    selectedImageFile = file;

    productPreviewUrl = URL.createObjectURL(file);

    getElement("imagePreview").innerHTML = `
        <img
            src="${productPreviewUrl}"
            alt="Selected product image"
        >
    `;

    getElement("imagePreview").classList.remove("hidden");

}
/* UPLOAD IMAGE */

async function uploadProductImage(file) {

    const extension = file.name.split(".").pop().toLowerCase();

    const filePath =
        `${crypto.randomUUID()}.${extension}`;

    const { error } = await adminSupabase.storage
        .from("product-images")
        .upload(filePath, file, {
            cacheControl: "3600",
            upsert: false,
            contentType: file.type
        });

    if (error) {
        throw error;
    }

    const { data } = adminSupabase.storage
        .from("product-images")
        .getPublicUrl(filePath);

    return {
        image_url: data.publicUrl,
        image_path: filePath
    };

}


/* DELETE OLD IMAGE */

async function deleteProductImage(imagePath) {

    if (!imagePath) return;

    const { error } = await adminSupabase.storage
        .from("product-images")
        .remove([imagePath]);

    if (error) {
        console.error("Unable to remove old image:", error);
    }

}


/* SAVE PRODUCT */

async function handleProductSave(event) {

    event.preventDefault();

    const button = getElement("saveProductButton");

    const message = getElement("formMessage");

    const name = getElement("productName").value.trim();

    const description =
        getElement("productDescription").value.trim();

    const priceInput = getElement("productPrice").value;

    const price = priceInput === ""
        ? null
        : Number(priceInput);

    if (!name) {

        showMessage(message, "Product name is required.", true);

        return;

    }

    if (price !== null && (!Number.isFinite(price) || price < 0)) {

        showMessage(message, "Enter a valid product price.", true);

        return;

    }


    const sizes = getElement("productSizes").value
        .split(",")
        .map(size => size.trim())
        .filter(Boolean);


    const productData = {

        name,

        description,

        category: getElement("productCategory").value,

        price,

        currency: getElement("productCurrency").value,

        availability: getElement("productAvailability").value,

        sizes,

        is_active: getElement("productActive").checked

    };


    button.disabled = true;

    button.textContent = "Saving...";


    let uploadedImagePath = null;

    try {

        if (selectedImageFile) {

            const uploadedImage = await uploadProductImage(selectedImageFile);

            productData.image_url = uploadedImage.image_url;

            productData.image_path = uploadedImage.image_path;

            uploadedImagePath = uploadedImage.image_path;

        }


        if (editingProduct) {

            const { error } = await adminSupabase
                .from("products")
                .update(productData)
                .eq("id", editingProduct.id);

            if (error) {
                throw error;
            }

            if (
                uploadedImagePath &&
                editingProduct.image_path
            ) {

                await deleteProductImage(editingProduct.image_path);

            }

        } else {

            const { error } = await adminSupabase
                .from("products")
                .insert(productData);

            if (error) {
                throw error;
            }

        }


        showMessage(
            message,
            editingProduct
                ? "Product updated successfully."
                : "Product added successfully."
        );

        await loadProducts();

        setTimeout(() => {
            closeProductModal();
        }, 700);


    } catch (error) {

        console.error("Product save error:", error);

        if (uploadedImagePath) {
            await deleteProductImage(uploadedImagePath);
        }

        showMessage(
            message,
            error.message || "Unable to save product.",
            true
        );

    } finally {

        button.disabled = false;

        button.textContent = "Save Product";

    }

}


/* DELETE PRODUCT */

async function deleteProduct(productId) {

    const product = products.find(item => item.id === productId);

    if (!product) return;

    const confirmed = confirm(
        `Are you sure you want to delete "${product.name}"? This action cannot be undone.`
    );

    if (!confirmed) return;


    try {

        const { error } = await adminSupabase
            .from("products")
            .delete()
            .eq("id", productId);

        if (error) {
            throw error;
        }

        if (product.image_path) {

            await deleteProductImage(product.image_path);

        }

        await loadProducts();

    } catch (error) {

        console.error("Product deletion error:", error);

        alert(error.message || "Unable to delete this product.");

    }

}


/* PRODUCT ACTIONS */

function handleProductActions(event) {

    const button = event.target.closest("[data-action]");

    if (!button) return;

    const productId = button.dataset.id;

    const action = button.dataset.action;

    const product = products.find(item => item.id === productId);

    if (!product) return;

    if (action === "edit") {

        openProductModal(product);

    }

    if (action === "delete") {

        deleteProduct(productId);

    }

}

/* ==========================================
   HOMEPAGE PROMOTION MANAGEMENT
========================================== */
    /* PROMOTION LINK VALIDATION */

function isValidPromotionLink(value) {

    const link = String(value || "").trim();

    if (!link) return false;

    // Allow internal section links.
    if (/^#[a-zA-Z][a-zA-Z0-9_-]*$/.test(link)) {
        return true;
    }

    // Reject protocol-relative URLs.
    if (link.startsWith("//")) {
        return false;
    }

    // Allow safe root-relative paths.
    if (link.startsWith("/")) {
        return true;
    }

    try {

        const destination = new URL(link);

        return (
            ["https:", "http:"].includes(destination.protocol) &&
            !destination.username &&
            !destination.password
        );

    } catch (error) {

        return false;

    }

}

async function loadPromotions() {

    const container = getElement("promotionList");

    container.innerHTML = `
        <div class="admin-loading">Loading promotions...</div>
    `;

    try {

        const { data, error } = await adminSupabase
            .from("site_promotions")
            .select("*")
            .order("display_order", { ascending: true });

        if (error) throw error;

        promotions = data || [];

        renderPromotions();

    } catch (error) {

        console.error("Promotion loading error:", error);

        container.innerHTML = `
            <div class="admin-empty">
                Unable to load promotions.
            </div>
        `;

    }

}


function renderPromotions() {

    const container = getElement("promotionList");

    if (!promotions.length) {

        container.innerHTML = `
            <div class="admin-empty">
                No promotions have been created yet.
            </div>
        `;

        return;

    }

    container.innerHTML = promotions.map(promotion => {

        const image = promotion.image_url
            ? `
                <img
                    src="${escapeHTML(promotion.image_url)}"
                    alt="${escapeHTML(promotion.title)}"
                >
            `
            : `<div class="managed-image-placeholder">U</div>`;

        return `
            <article class="managed-content-card">

                <div class="managed-content-image">
                    ${image}
                </div>

                <div class="managed-content-details">

                    <h4>${escapeHTML(promotion.title)}</h4>

                    <p>
                        ${escapeHTML(promotion.subtitle || "No description")}
                    </p>

                    <div class="product-badges">

                        <span class="badge">
                            Order: ${Number(promotion.display_order || 0)}
                        </span>

                        <span class="badge ${
                            promotion.is_active ? "" : "hidden-badge"
                        }">
                            ${promotion.is_active ? "Published" : "Hidden"}
                        </span>

                    </div>

                </div>

                <div class="managed-content-actions">

                    <button
                        type="button"
                        class="action-button"
                        data-promotion-action="edit"
                        data-id="${promotion.id}"
                    >
                        Edit
                    </button>

                    <button
                        type="button"
                        class="action-button delete"
                        data-promotion-action="delete"
                        data-id="${promotion.id}"
                    >
                        Delete
                    </button>

                </div>

            </article>
        `;

    }).join("");

}


function resetPromotionForm() {

    getElement("promotionForm").reset();

    getElement("promotionId").value = "";

    getElement("promotionFormTitle").textContent =
        "Create Promotion";

    getElement("promotionButtonText").value =
        "Explore Collection";

    getElement("promotionButtonLink").value =
        "#fashion";

    getElement("promotionOrder").value = "0";

    getElement("promotionActive").checked = true;

    getElement("promotionImagePreview").innerHTML = "";

    getElement("promotionImagePreview").classList.add("hidden");

    getElement("promotionImage").value = "";

    getElement("promotionMessage").textContent = "";

    editingPromotion = null;

    selectedPromotionImage = null;

    if (promotionPreviewUrl) {

    URL.revokeObjectURL(promotionPreviewUrl);

    promotionPreviewUrl = null;

    }
}

function openPromotionEditor(promotion) {

    resetPromotionForm();

    editingPromotion = promotion;

    getElement("promotionId").value = promotion.id;

    getElement("promotionFormTitle").textContent =
        "Edit Promotion";

    getElement("promotionTitle").value = promotion.title;

    getElement("promotionSubtitle").value =
        promotion.subtitle || "";

    getElement("promotionButtonText").value =
        promotion.button_text || "Explore Collection";

    getElement("promotionButtonLink").value =
        promotion.button_link || "#fashion";

    getElement("promotionOrder").value =
        promotion.display_order ?? 0;

    getElement("promotionActive").checked =
        promotion.is_active;

    if (promotion.image_url) {

        getElement("promotionImagePreview").innerHTML = `
            <img
                src="${escapeHTML(promotion.image_url)}"
                alt="Current promotion image"
            >
        `;

        getElement("promotionImagePreview").classList.remove("hidden");

    }

    getElement("promotions").scrollIntoView({
        behavior: "smooth"
    });

}


function handlePromotionImageSelection(event) {

    const file = event.target.files[0];

    selectedPromotionImage = null;

    if (promotionPreviewUrl) {
        URL.revokeObjectURL(promotionPreviewUrl);
        promotionPreviewUrl = null;
    }

    if (!file) {

        if (editingPromotion && editingPromotion.image_url) {

            getElement("promotionImagePreview").innerHTML = `
                <img
                    src="${escapeHTML(editingPromotion.image_url)}"
                    alt="Current promotion image"
                >
            `;

            getElement("promotionImagePreview").classList.remove("hidden");

        } else {

            getElement("promotionImagePreview").innerHTML = "";

            getElement("promotionImagePreview").classList.add("hidden");

        }

        return;

    }

    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    if (!allowedTypes.includes(file.type)) {

        event.target.value = "";

        alert("Please select a JPG, PNG or WebP image.");

        return;

    }

    if (file.size > 5 * 1024 * 1024) {

        event.target.value = "";

        alert("Image size must not exceed 5 MB.");

        return;

    }

    selectedPromotionImage = file;

    promotionPreviewUrl = URL.createObjectURL(file);

    getElement("promotionImagePreview").innerHTML = `
        <img
            src="${promotionPreviewUrl}"
            alt="Selected promotion image"
        >
    `;

    getElement("promotionImagePreview").classList.remove("hidden");

}
async function uploadPromotionImage(file) {

    const extension = file.name.split(".").pop().toLowerCase();

    const filePath =
        `promotions/${crypto.randomUUID()}.${extension}`;

    const { error } = await adminSupabase.storage
        .from("product-images")
        .upload(filePath, file, {
            cacheControl: "3600",
            upsert: false,
            contentType: file.type
        });

    if (error) throw error;

    const { data } = adminSupabase.storage
        .from("product-images")
        .getPublicUrl(filePath);

    return {
        image_url: data.publicUrl,
        image_path: filePath
    };

}


async function handlePromotionSave(event) {

    event.preventDefault();

    const button = getElement("savePromotionButton");

    const message = getElement("promotionMessage");

    const title = getElement("promotionTitle").value.trim();

    const rawOrder = getElement("promotionOrder").value;

    const displayOrder = Number(rawOrder);

    if (!title) {

        showMessage(message, "Promotion title is required.", true);

        return;

    }

    if (!Number.isInteger(displayOrder) || displayOrder < 0) {

        showMessage(message, "Enter a valid display order.", true);

        return;

    }

    const promotionData = {

        title,

        subtitle: getElement("promotionSubtitle").value.trim(),

        button_text:
            getElement("promotionButtonText").value.trim() ||
            "Explore Collection",

        button_link:
            getElement("promotionButtonLink").value.trim() ||
            "#fashion",

        display_order: displayOrder,

        is_active: getElement("promotionActive").checked

    };

    const buttonLink = promotionData.button_link;

if (!isValidPromotionLink(buttonLink)) {

    showMessage(
        message,
        "Enter a valid HTTP/HTTPS website address or an internal section such as #fashion.",
        true
    );

    return;

}
    button.disabled = true;

    button.textContent = "Saving...";

    let uploadedImagePath = null;

    try {

        if (selectedPromotionImage) {

            const uploaded = await uploadPromotionImage(
                selectedPromotionImage
            );

            promotionData.image_url = uploaded.image_url;

            promotionData.image_path = uploaded.image_path;

            uploadedImagePath = uploaded.image_path;

        }

        if (editingPromotion) {

            const { error } = await adminSupabase
                .from("site_promotions")
                .update(promotionData)
                .eq("id", editingPromotion.id);

            if (error) throw error;

            if (
                uploadedImagePath &&
                editingPromotion.image_path
            ) {

                await deleteProductImage(
                    editingPromotion.image_path
                );

            }

        } else {

            const { error } = await adminSupabase
                .from("site_promotions")
                .insert(promotionData);

            if (error) throw error;

        }

        showMessage(message, "Promotion saved successfully.");

        await loadPromotions();

        setTimeout(resetPromotionForm, 700);

    } catch (error) {

        console.error("Promotion save error:", error);

        if (uploadedImagePath) {
            await deleteProductImage(uploadedImagePath);
        }

        showMessage(
            message,
            error.message || "Unable to save promotion.",
            true
        );

    } finally {

        button.disabled = false;

        button.textContent = "Save Promotion";

    }

}


async function deletePromotion(promotionId) {

    const promotion = promotions.find(
        item => item.id === promotionId
    );

    if (!promotion) return;

    if (!confirm(
        `Delete the promotion "${promotion.title}"?`
    )) return;

    try {

        const { error } = await adminSupabase
            .from("site_promotions")
            .delete()
            .eq("id", promotionId);

        if (error) throw error;

        if (promotion.image_path) {

            await deleteProductImage(promotion.image_path);

        }

        await loadPromotions();

        if (
            editingPromotion &&
            editingPromotion.id === promotionId
        ) {
            resetPromotionForm();
        }

    } catch (error) {

        console.error("Promotion deletion error:", error);

        alert(error.message || "Unable to delete promotion.");

    }

}


function handlePromotionActions(event) {

    const button = event.target.closest(
        "[data-promotion-action]"
    );

    if (!button) return;

    const promotion = promotions.find(
        item => item.id === button.dataset.id
    );

    if (!promotion) return;

    if (button.dataset.promotionAction === "edit") {

        openPromotionEditor(promotion);

    }

    if (button.dataset.promotionAction === "delete") {

        deletePromotion(promotion.id);

    }

}


/* ==========================================
   TESTIMONIAL MANAGEMENT
========================================== */

async function loadTestimonials() {

    const container = getElement("testimonialList");

    container.innerHTML = `
        <div class="admin-loading">Loading testimonials...</div>
    `;

    try {

        const { data, error } = await adminSupabase
            .from("testimonials")
            .select("*")
            .order("display_order", { ascending: true });

        if (error) throw error;

        testimonials = data || [];

        renderManagedTestimonials();

    } catch (error) {

        console.error("Testimonial loading error:", error);

        container.innerHTML = `
            <div class="admin-empty">
                Unable to load testimonials.
            </div>
        `;

    }

}


function renderManagedTestimonials() {

    const container = getElement("testimonialList");

    if (!testimonials.length) {

        container.innerHTML = `
            <div class="admin-empty">
                No customer testimonials have been added yet.
            </div>
        `;

        return;

    }

    container.innerHTML = testimonials.map(testimonial => {

        return `
            <article class="managed-content-card">

                <div class="testimonial-preview-avatar">
                    ${escapeHTML(
                        String(testimonial.customer_name || "U")
                            .charAt(0)
                            .toUpperCase()
                    )}
                </div>

                <div class="managed-content-details">

                    <h4>${escapeHTML(testimonial.customer_name)}</h4>

                    <p>${escapeHTML(testimonial.message)}</p>

                    <small>
                        ${escapeHTML(
                            testimonial.customer_role || "Uplift customer"
                        )}
                    </small>

                    <div class="product-badges">

                        <span class="badge">
                            Order: ${Number(testimonial.display_order || 0)}
                        </span>

                        <span class="badge ${
                            testimonial.is_active ? "" : "hidden-badge"
                        }">
                            ${testimonial.is_active ? "Published" : "Hidden"}
                        </span>

                    </div>

                </div>

                <div class="managed-content-actions">

                    <button
                        type="button"
                        class="action-button"
                        data-testimonial-action="edit"
                        data-id="${testimonial.id}"
                    >
                        Edit
                    </button>

                    <button
                        type="button"
                        class="action-button delete"
                        data-testimonial-action="delete"
                        data-id="${testimonial.id}"
                    >
                        Delete
                    </button>

                </div>

            </article>
        `;

    }).join("");

}


function resetTestimonialForm() {

    getElement("testimonialForm").reset();

    getElement("testimonialId").value = "";

    getElement("testimonialFormTitle").textContent =
        "Add Customer Testimonial";

    getElement("testimonialOrder").value = "0";

    getElement("testimonialActive").checked = true;

    getElement("testimonialMessageStatus").textContent = "";

    editingTestimonial = null;

}


function openTestimonialEditor(testimonial) {

    resetTestimonialForm();

    editingTestimonial = testimonial;

    getElement("testimonialId").value = testimonial.id;

    getElement("testimonialFormTitle").textContent =
        "Edit Testimonial";

    getElement("testimonialName").value =
        testimonial.customer_name;

    getElement("testimonialRole").value =
        testimonial.customer_role || "";

    getElement("testimonialMessage").value =
        testimonial.message;

    getElement("testimonialOrder").value =
        testimonial.display_order ?? 0;

    getElement("testimonialActive").checked =
        testimonial.is_active;

    getElement("testimonials").scrollIntoView({
        behavior: "smooth"
    });

}


async function handleTestimonialSave(event) {

    event.preventDefault();

    const button = getElement("saveTestimonialButton");

    const message = getElement("testimonialMessageStatus");

    const customerName =
        getElement("testimonialName").value.trim();

    const customerRole =
        getElement("testimonialRole").value.trim();

    const customerMessage =
        getElement("testimonialMessage").value.trim();

    const displayOrder =
        Number(getElement("testimonialOrder").value);

    if (!customerName || !customerMessage) {

        showMessage(
            message,
            "Customer name and review are required.",
            true
        );

        return;

    }

    if (!Number.isInteger(displayOrder) || displayOrder < 0) {

        showMessage(message, "Enter a valid display order.", true);

        return;

    }

    const testimonialData = {

        customer_name: customerName,

        customer_role: customerRole,

        message: customerMessage,

        display_order: displayOrder,

        is_active: getElement("testimonialActive").checked

    };

    button.disabled = true;

    button.textContent = "Saving...";

    try {

        if (editingTestimonial) {

            const { error } = await adminSupabase
                .from("testimonials")
                .update(testimonialData)
                .eq("id", editingTestimonial.id);

            if (error) throw error;

        } else {

            const { error } = await adminSupabase
                .from("testimonials")
                .insert(testimonialData);

            if (error) throw error;

        }

        showMessage(message, "Testimonial saved successfully.");

        await loadTestimonials();

        setTimeout(resetTestimonialForm, 700);

    } catch (error) {

        console.error("Testimonial save error:", error);

        showMessage(
            message,
            error.message || "Unable to save testimonial.",
            true
        );

    } finally {

        button.disabled = false;

        button.textContent = "Save Testimonial";

    }

}


async function deleteTestimonial(testimonialId) {

    const testimonial = testimonials.find(
        item => item.id === testimonialId
    );

    if (!testimonial) return;

    if (!confirm(
        `Delete the testimonial from "${testimonial.customer_name}"?`
    )) return;

    try {

        const { error } = await adminSupabase
            .from("testimonials")
            .delete()
            .eq("id", testimonialId);

        if (error) throw error;

        await loadTestimonials();

        if (
            editingTestimonial &&
            editingTestimonial.id === testimonialId
        ) {
            resetTestimonialForm();
        }

    } catch (error) {

        console.error("Testimonial deletion error:", error);

        alert(error.message || "Unable to delete testimonial.");

    }

}


function handleTestimonialActions(event) {

    const button = event.target.closest(
        "[data-testimonial-action]"
    );

    if (!button) return;

    const testimonial = testimonials.find(
        item => item.id === button.dataset.id
    );

    if (!testimonial) return;

    if (button.dataset.testimonialAction === "edit") {

        openTestimonialEditor(testimonial);

    }

    if (button.dataset.testimonialAction === "delete") {

        deleteTestimonial(testimonial.id);

    }

                }

/* EVENT LISTENERS */

function initialiseAdminEvents() {

    getElement("loginForm").addEventListener(
        "submit",
        handleLogin
    );

    getElement("logoutButton").addEventListener(
        "click",
        handleLogout
    );

    getElement("addProductButton").addEventListener(
        "click",
        () => openProductModal()
    );

    getElement("closeModalButton").addEventListener(
        "click",
        closeProductModal
    );

    getElement("cancelProductButton").addEventListener(
        "click",
        closeProductModal
    );

    getElement("modalBackdrop").addEventListener(
        "click",
        closeProductModal
    );

    getElement("productForm").addEventListener(
        "submit",
        handleProductSave
    );

    getElement("productImage").addEventListener(
        "change",
        handleImageSelection
    );

    getElement("productList").addEventListener(
        "click",
        handleProductActions
    );

    getElement("productSearch").addEventListener(
        "input",
        renderAdminProducts
    );

    getElement("categoryFilter").addEventListener(
        "change",
        renderAdminProducts
    );

    getElement("visibilityFilter").addEventListener(
        "change",
        renderAdminProducts
    );
/* PROMOTION EVENTS */

getElement("promotionForm").addEventListener(
    "submit",
    handlePromotionSave
);

getElement("promotionImage").addEventListener(
    "change",
    handlePromotionImageSelection
);

getElement("cancelPromotionButton").addEventListener(
    "click",
    resetPromotionForm
);

getElement("promotionList").addEventListener(
    "click",
    handlePromotionActions
);


/* TESTIMONIAL EVENTS */

getElement("testimonialForm").addEventListener(
    "submit",
    handleTestimonialSave
);

getElement("cancelTestimonialButton").addEventListener(
    "click",
    resetTestimonialForm
);

getElement("testimonialList").addEventListener(
    "click",
    handleTestimonialActions
);
    
}


/* APPLICATION STARTUP */

document.addEventListener("DOMContentLoaded", async () => {

    try {

        initialiseAdminSupabase();

        initialiseAdminEvents();

        const { data, error } = await adminSupabase.auth.getSession();

        if (error) {
            throw error;
        }

        if (data.session) {

            await showAuthenticatedDashboard(data.session.user);

        } else {

            getElement("loginScreen").classList.remove("hidden");

        }

    } catch (error) {

        console.error("Admin startup error:", error);

        getElement("loginScreen").classList.remove("hidden");

        showMessage(
            getElement("loginMessage"),
            "Unable to initialise the dashboard. Please refresh the page.",
            true
        );

    }

});
