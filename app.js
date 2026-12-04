const business = UPLIFT_CONFIG.business;

let supabaseClient = null;
let allProducts = [];


/* INITIALISE SUPABASE */

function initialiseSupabase() {
    if (!window.supabase || !UPLIFT_CONFIG.supabaseUrl ||
        !UPLIFT_CONFIG.supabaseAnonKey) {
        return;
    }

    supabaseClient = window.supabase.createClient(
        UPLIFT_CONFIG.supabaseUrl,
        UPLIFT_CONFIG.supabaseAnonKey
    );
}


/* WHATSAPP ORDER LINK */

function createWhatsAppLink(product) {
    const message = [
        `Hello ${business.name},`,
        "",
        `I am interested in: ${product.name}.`,
        product.price ? `Listed price: ${formatPrice(product.price, product.currency)}.` : "",
        "",
        "Please provide more information about this product."
    ].filter(Boolean).join("\n");

    return `https://wa.me/${business.whatsapp}?text=${encodeURIComponent(message)}`;
}


/* PRICE FORMATTING */

function formatPrice(price, currency = "NGN") {
    const amount = Number(price);

    if (!Number.isFinite(amount)) {
        return "";
    }

    return new Intl.NumberFormat("en-NG", {
        style: "currency",
        currency: currency || "NGN",
        maximumFractionDigits: 2
    }).format(amount);
}


/* SAFE HTML OUTPUT */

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


/* PRODUCT CARD */

function createProductCard(product) {
    const name = escapeHTML(product.name);
    const description = escapeHTML(product.description || "Discover this item from our collection.");
    const category = escapeHTML(product.category || "Collection");

    const price = product.price !== null && product.price !== undefined
        ? formatPrice(product.price, product.currency || "NGN")
        : "";

    const image = product.image_url
        ? `
            <img
                src="${escapeHTML(product.image_url)}"
                alt="${name}"
                loading="lazy"
                onerror="this.style.display='none'; this.nextElementSibling.style.display='grid';"
            >
            <div class="product-image-placeholder" style="display:none;">U</div>
        `
        : `<div class="product-image-placeholder">U</div>`;

    return `
        <article class="product-card">

            <div class="product-image">
                ${image}
            </div>

            <div class="product-info">

                <span class="product-category">${category}</span>

                <h3>${name}</h3>

                <p class="product-description">${description}</p>

                ${price ? `<strong class="product-price">${price}</strong>` : ""}

                <a
                    class="product-order"
                    href="${createWhatsAppLink(product)}"
                    target="_blank"
                    rel="noopener"
                >
                    ENQUIRE / ORDER →
                </a>

            </div>

        </article>
    `;
}


/* DISPLAY PRODUCTS */

function renderProducts(products, containerId) {
    const container = document.getElementById(containerId);

    if (!container) return;

    if (!products.length) {
        container.innerHTML = `
            <div class="empty-message">
                New arrivals will be added to this collection soon.
                Please check back or contact us on WhatsApp.
            </div>
        `;

        return;
    }

    container.innerHTML = products
        .map(createProductCard)
        .join("");
}


/* LOAD PRODUCTS FROM SUPABASE */

async function loadProducts() {
    if (!supabaseClient) {
        showProductError();
        return;
    }

    try {
        const { data, error } = await supabaseClient
            .from("products")
            .select("*")
            .eq("is_active", true)
            .order("created_at", { ascending: false });

        if (error) {
            throw error;
        }

        allProducts = data || [];

        const fashionProducts = allProducts.filter(product =>
            ["corporate", "casual", "girls"].includes(
                String(product.category).toLowerCase()
            )
        );

        const kitchenProducts = allProducts.filter(product =>
            String(product.category).toLowerCase() === "kitchen"
        );

        renderProducts(fashionProducts, "fashionProducts");
        renderProducts(kitchenProducts, "kitchenProducts");

    } catch (error) {
        console.error("Unable to load products:", error);

        showProductError();
    }
}


/* PRODUCT LOADING ERROR */

function showProductError() {
    const message = `
        <div class="empty-message">
            Our collection is being updated.
            Please contact us on WhatsApp for available products.
        </div>
    `;

    document.getElementById("fashionProducts").innerHTML = message;
    document.getElementById("kitchenProducts").innerHTML = message;
}


/* FASHION FILTERS */

function initialiseFilters() {
    const filters = document.querySelectorAll("#fashionFilters .filter-button");

    filters.forEach(button => {
        button.addEventListener("click", () => {

            filters.forEach(item => item.classList.remove("active"));

            button.classList.add("active");

            const selectedCategory = button.dataset.filter;

            const fashionProducts = allProducts.filter(product =>
                ["corporate", "casual", "girls"].includes(
                    String(product.category).toLowerCase()
                )
            );

            const filteredProducts = selectedCategory === "all"
                ? fashionProducts
                : fashionProducts.filter(product =>
                    String(product.category).toLowerCase() === selectedCategory
                );

            renderProducts(filteredProducts, "fashionProducts");

        });
    });
}


/* MOBILE NAVIGATION */

function initialiseNavigation() {
    const toggle = document.getElementById("menuToggle");
    const navigation = document.getElementById("mainNav");

    if (!toggle || !navigation) return;

    toggle.addEventListener("click", () => {
        const isOpen = navigation.classList.toggle("open");

        toggle.setAttribute("aria-expanded", String(isOpen));
    });

    navigation.querySelectorAll("a").forEach(link => {
        link.addEventListener("click", () => {
            navigation.classList.remove("open");
            toggle.setAttribute("aria-expanded", "false");
        });
    });
}


/* FOOTER YEAR */

function initialiseFooter() {
    const year = document.getElementById("currentYear");

    if (year) {
        year.textContent = new Date().getFullYear();
    }
}


/* START APPLICATION */

document.addEventListener("DOMContentLoaded", async () => {

    initialiseSupabase();

    initialiseNavigation();

    initialiseFilters();

    initialiseFooter();

    await loadProducts();

});
