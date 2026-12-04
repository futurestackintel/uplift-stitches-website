let reviewSupabase = null;

function initialiseReviewPage() {

    if (
        !window.supabase ||
        !window.UPLIFT_CONFIG
    ) {
        showReviewMessage(
            "The review form could not load. Please refresh the page.",
            true
        );

        return;
    }

    reviewSupabase = window.supabase.createClient(
        UPLIFT_CONFIG.supabaseUrl,
        UPLIFT_CONFIG.supabaseAnonKey
    );

    const form = document.getElementById("customerReviewForm");

    form.addEventListener("submit", handleReviewSubmission);

    document.getElementById("reviewYear").textContent =
        new Date().getFullYear();

}


function showReviewMessage(message, isError = false) {

    const element = document.getElementById("reviewFormMessage");

    element.textContent = message;

    element.className = isError
        ? "form-message error"
        : "form-message success";

}


async function handleReviewSubmission(event) {

    event.preventDefault();

    if (!reviewSupabase) {
        showReviewMessage(
            "The review service is unavailable. Please refresh the page.",
            true
        );

        return;
    }

    const form = document.getElementById("customerReviewForm");

    const button = document.getElementById("submitReviewButton");

    const customerName =
        document.getElementById("customerName").value.trim();

    const ratingInput =
        document.querySelector('input[name="rating"]:checked');

    const reviewTitle =
        document.getElementById("reviewTitle").value.trim();

    const productOrService =
        document.getElementById("reviewSubject").value.trim();

    const message =
        document.getElementById("reviewMessage").value.trim();

    const honeypot =
        document.getElementById("website").value.trim();


    // Reject automated submissions that fill the hidden field.
    if (honeypot) {
        showReviewMessage(
            "Your review could not be submitted.",
            true
        );

        return;
    }


    const rating = Number(ratingInput?.value);

    if (
        customerName.length < 2 ||
        customerName.length > 100
    ) {
        showReviewMessage(
            "Please enter a name between 2 and 100 characters.",
            true
        );

        return;
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        showReviewMessage(
            "Please select a rating between 1 and 5 stars.",
            true
        );

        return;
    }

    if (message.length < 15 || message.length > 1200) {
        showReviewMessage(
            "Your review must contain between 15 and 1,200 characters.",
            true
        );

        return;
    }

    button.disabled = true;
    button.textContent = "Submitting...";

    showReviewMessage("");


    try {

        const { error } = await reviewSupabase
            .from("customer_reviews")
            .insert({
                customer_name: customerName,
                rating,
                review_title: reviewTitle || null,
                product_or_service: productOrService || null,
                message,
                status: "pending"
            });

        if (error) {
            throw error;
        }

        form.reset();

        showReviewMessage(
            "Thank you! Your review has been submitted and is awaiting approval."
        );

    } catch (error) {

        console.error("Customer review submission error:", error);

        showReviewMessage(
            "We couldn't submit your review right now. Please try again later.",
            true
        );

    } finally {

        button.disabled = false;
        button.textContent = "Submit My Review";

    }

}


document.addEventListener("DOMContentLoaded", initialiseReviewPage);
