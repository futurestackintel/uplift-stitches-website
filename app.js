const business = UPLIFT_CONFIG.business;

let supabaseClient = null;
let allProducts = [];


/* INITIALISE SUPABASE */

function initialiseSupabase() {

    if (
        !window.supabase ||
        !UPLIFT_CONFIG.supabaseUrl ||
        !UPLIFT_CONFIG.supabaseAnonKey
    ) {
        return;
    }

    supabaseClient = window.supabase.createClient(
        UPLIFT_CONFIG.supabaseUrl,
        UPLIFT_CONFIG.supabaseAnonKey
    );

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


/* PRICE FORMATTING */

function formatPrice(price, currency = "NGN") {

    const amount = Number(price);

    if (!Number.isFinite(amount)) {
        return "";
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

/* WHATSAPP ORDER LINK */

function createWhatsAppLink(product) {

    const message = [
        `Hello ${business.name},`,
        "",
        `I am interested in: ${product.name}.`,
        product.price !== null && product.price !== undefined
            ? `Listed price: ${formatPrice(product.price, product.currency)}.`
            : "",
        "",
        "Please provide more information about this product."
    ].filter(Boolean).join("\n");

    return `https://wa.me/${business.whatsapp}?text=${encodeURIComponent(message)}`;

}


/* PRODUCT CARD */

function createProductCard(product) {

    const name = escapeHTML(product.name);

    const description = escapeHTML(
        product.description ||
        "Discover this item from our collection."
    );

    const category = escapeHTML(
        product.category || "Collection"
    );

    const price = product.price !== null && product.price !== undefined
        ? formatPrice(product.price, product.currency || "NGN")
        : "";

    const availability = product.availability || "available";

    const availabilityLabels = {
        available: "Available",
        out_of_stock: "Currently unavailable",
        preorder: "Available for pre-order"
    };

    const availabilityLabel = availabilityLabels[availability]
        || "Availability on request";

    const sizes = Array.isArray(product.sizes)
        ? product.sizes.filter(Boolean)
        : [];

    const imageMarkup = product.image_url
        ? `
            <img
                src="${escapeHTML(product.image_url)}"
                alt="${name}"
                loading="lazy"
                class="product-photo"
            >
            <div class="product-image-placeholder" hidden>U</div>
        `
        : `<div class="product-image-placeholder">U</div>`;

    const whatsappLink = escapeHTML(createWhatsAppLink(product));

    const orderLabel = availability === "out_of_stock"
        ? "ASK ABOUT AVAILABILITY →"
        : availability === "preorder"
            ? "PRE-ORDER ON WHATSAPP →"
            : "ENQUIRE / ORDER →";

    return `
        <article class="product-card">

            <div class="product-image">

                ${imageMarkup}

                <span class="availability-badge availability-${escapeHTML(availability)}">
                    ${escapeHTML(availabilityLabel)}
                </span>

            </div>

            <div class="product-info">

                <span class="product-category">
                    ${category}
                </span>

                <h3>${name}</h3>

                <p class="product-description">
                    ${description}
                </p>

                ${sizes.length
                    ? `
                        <p class="product-sizes">
                            <strong>Sizes:</strong>
                            ${escapeHTML(sizes.join(", "))}
                        </p>
                    `
                    : ""
                }

                ${price
                    ? `<strong class="product-price">${escapeHTML(price)}</strong>`
                    : ""
                }

                <a
                    class="product-order"
                    href="${whatsappLink}"
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    ${orderLabel}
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
                Please contact us on WhatsApp for available products.
            </div>
        `;

        return;

    }

    container.innerHTML = products
        .map(createProductCard)
        .join("");

    // Replace unavailable product photos with the branded fallback.
    container.querySelectorAll(".product-photo").forEach(image => {

        image.addEventListener("error", () => {

            image.hidden = true;

            const fallback = image.nextElementSibling;

            if (fallback) {
                fallback.hidden = false;
            }

        }, { once: true });

    });

}

/* LOAD PRODUCTS */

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

        renderFashionProducts();
        renderKitchenProducts();

    } catch (error) {

        console.error("Unable to load products:", error);

        showProductError();

    }

}


/* FASHION COLLECTION */

function renderFashionProducts(selectedCategory = "all") {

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

}


/* KITCHEN COLLECTION */

function renderKitchenProducts() {

    const kitchenProducts = allProducts.filter(product =>
        String(product.category).toLowerCase() === "kitchen"
    );

    renderProducts(kitchenProducts, "kitchenProducts");

}


/* PRODUCT LOADING ERROR */

function showProductError() {

    const message = `
        <div class="empty-message">
            Our collection is being updated.
            Please contact us on WhatsApp for available products.
        </div>
    `;

    const fashion = document.getElementById("fashionProducts");
    const kitchen = document.getElementById("kitchenProducts");

    if (fashion) fashion.innerHTML = message;
    if (kitchen) kitchen.innerHTML = message;

}


/* LOAD PROMOTIONS */

/* LOAD PROMOTIONS */

async function loadPromotions() {

    if (!supabaseClient) return;

    const container = document.getElementById("promotionGrid");

    if (!container) return;

    try {

        const { data, error } = await supabaseClient
            .from("site_promotions")
            .select("*")
            .eq("is_active", true)
            .order("display_order", { ascending: true });

        if (error) throw error;

        container.replaceChildren();

        if (!data || !data.length) return;

        data.forEach(promotion => {

            const card = document.createElement("article");
            card.className = "featured-card";

            if (promotion.image_url) {

                try {

                    const imageUrl = new URL(
                        promotion.image_url,
                        window.location.origin
                    );

                    if (
                        ["https:", "http:"].includes(imageUrl.protocol)
                    ) {

                        card.style.backgroundImage =
                            `linear-gradient(0deg, rgba(8,35,23,.9), rgba(8,35,23,.12)), url("${imageUrl.href}")`;

                        card.style.backgroundSize = "cover";
                        card.style.backgroundPosition = "center";

                    }

                } catch (error) {

                    console.warn("Invalid promotion image URL.");

                }

            }

            const content = document.createElement("div");
            content.className = "featured-card-content";

            const eyebrow = document.createElement("span");
            eyebrow.textContent = "THE UPLIFT SELECTION";

            const title = document.createElement("h3");
            title.textContent = promotion.title || "";

            const subtitle = document.createElement("p");
            subtitle.textContent = promotion.subtitle || "";

            const button = document.createElement("a");

            button.textContent =
                `${promotion.button_text || "Explore Collection"} →`;

            const rawLink = String(
                promotion.button_link || "#fashion"
            ).trim();

            if (rawLink.startsWith("#")) {

                button.href = rawLink;

            } else {

                try {

                    const destination = new URL(
                        rawLink,
                        window.location.origin
                    );

                    if (
                        ["https:", "http:"].includes(destination.protocol)
                    ) {

                        button.href = destination.href;

                        if (destination.origin !== window.location.origin) {

                            button.target = "_blank";
                            button.rel = "noopener noreferrer";

                        }

                    } else {

                        button.href = "#fashion";

                    }

                } catch (error) {

                    button.href = "#fashion";

                }

            }

            content.append(
                eyebrow,
                title,
                subtitle,
                button
            );

            card.appendChild(content);

            container.appendChild(card);

        });

    } catch (error) {

        console.error("Unable to load promotions:", error);

    }

}


/* LOAD TESTIMONIALS */

async function loadTestimonials() {

    if (!supabaseClient) return;

    const container = document.getElementById("testimonialGrid");

    if (!container) return;

    try {

        const { data, error } = await supabaseClient
            .from("testimonials")
            .select("*")
            .eq("is_active", true)
            .order("display_order", { ascending: true });

        if (error) {
            throw error;
        }

        if (!data || !data.length) {

    container.innerHTML = `
        <div class="empty-message">
            We look forward to sharing our customers' experiences here.
        </div>
    `;

    return;

}

        container.innerHTML = data.map(testimonial => {

            const name = escapeHTML(testimonial.customer_name);
            const role = escapeHTML(
                testimonial.customer_role || "Uplift customer"
            );

            const message = escapeHTML(testimonial.message);

            const initial = escapeHTML(
                String(testimonial.customer_name || "U")
                    .charAt(0)
                    .toUpperCase()
            );

            return `
                <article class="testimonial-card">

                    <div class="testimonial-stars">
                        ★★★★★
                    </div>

                    <p>${message}</p>

                    <div class="testimonial-author">

                        <span class="testimonial-avatar">
                            ${initial}
                        </span>

                        <div>
                            <strong>${name}</strong>
                            <small>${role}</small>
                        </div>

                    </div>

                </article>
            `;

        }).join("");

    } catch (error) {

        console.error("Unable to load testimonials:", error);

    }

}


/* FASHION FILTERS */

function initialiseFilters() {

    const filters = document.querySelectorAll(
        "#fashionFilters .filter-button"
    );

    filters.forEach(button => {

        button.addEventListener("click", () => {

            filters.forEach(item =>
                item.classList.remove("active")
            );

            button.classList.add("active");

            renderFashionProducts(button.dataset.filter);

        });

    });

}


/* MOBILE NAVIGATION */

function initialiseNavigation() {

    const toggle = document.getElementById("menuToggle");
    const navigation = document.getElementById("mainNav");

    if (!toggle || !navigation) return;

    function closeNavigation() {

        navigation.classList.remove("open");

        toggle.setAttribute("aria-expanded", "false");

        toggle.setAttribute("aria-label", "Open navigation menu");

    }

    toggle.addEventListener("click", () => {

        const isOpen = navigation.classList.toggle("open");

        toggle.setAttribute(
            "aria-expanded",
            String(isOpen)
        );

        toggle.setAttribute(
            "aria-label",
            isOpen ? "Close navigation menu" : "Open navigation menu"
        );

    });

    navigation.querySelectorAll("a").forEach(link => {

        link.addEventListener("click", closeNavigation);

    });

    document.addEventListener("keydown", event => {

        if (event.key === "Escape") {

            closeNavigation();

            toggle.focus();

        }

    });

    document.addEventListener("click", event => {

        if (
            navigation.classList.contains("open") &&
            !navigation.contains(event.target) &&
            !toggle.contains(event.target)
        ) {

            closeNavigation();

        }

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

    await Promise.all([
        loadProducts(),
        loadPromotions(),
        loadTestimonials()
    ]);

});
