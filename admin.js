let adminSupabase = null;

let products = [];

let editingProduct = null;

let selectedImageFile = null;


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

    if (price === null || price === undefined) {
        return "Price on request";
    }

    return new Intl.NumberFormat("en-NG", {
        style: "currency",
        currency,
        maximumFractionDigits: 2
    }).format(Number(price));

}


/* AUTHENTICATION */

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

    await loadProducts();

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

}


/* IMAGE SELECTION */

function handleImageSelection(event) {

    const file = event.target.files[0];

    if (!file) {
        return;
    }

    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    if (!allowedTypes.includes(file.type)) {

        alert("Please select a JPG, PNG or WebP image.");

        event.target.value = "";

        return;

    }

    if (file.size > 5 * 1024 * 1024) {

        alert("Image size must not exceed 5 MB.");

        event.target.value = "";

        return;

    }

    selectedImageFile = file;

    const previewUrl = URL.createObjectURL(file);

    getElement("imagePreview").innerHTML = `
        <img src="${previewUrl}" alt="Selected product image">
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
