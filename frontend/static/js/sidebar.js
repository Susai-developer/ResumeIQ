/* Mobile drawer, notifications, page search and Target Resume popup */

(function () {

    const app = document.getElementById("app");

    if (!app) return;


    /* =====================================================
       MOBILE SIDEBAR
    ===================================================== */

    function setOpen(open) {

        app.classList.toggle("nav-open", open);

        document.body.style.overflow = open ? "hidden" : "";

    }


    document.querySelectorAll("[data-nav-open]").forEach(function (button) {

        button.addEventListener("click", function () {

            setOpen(true);

        });

    });


    document.querySelectorAll("[data-nav-close]").forEach(function (button) {

        button.addEventListener("click", function () {

            setOpen(false);

        });

    });


    window.addEventListener("resize", function () {

        if (window.innerWidth > 960) {

            setOpen(false);

        }

    });


    /* =====================================================
       TARGET YOUR RESUME POPUP
    ===================================================== */

    const modal = document.getElementById("targetResumeModal");

    const closeModalButton = document.getElementById("closeTargetResumeModal");

    const targetResumeForm = document.getElementById("targetResumeForm");


    function openTargetResumePopup() {

        setOpen(false);

        if (!modal) {

            console.error("Target Resume popup was not found.");

            return;

        }

        if (typeof modal.showModal === "function") {

            if (!modal.open) {

                modal.showModal();

            }

        } else {

            modal.hidden = false;

            modal.classList.add("active", "show", "open");

            modal.setAttribute("aria-hidden", "false");

        }

        document.dispatchEvent(
            new CustomEvent("resumeiq:open-target-modal")
        );

    }


    function closeTargetResumePopup() {

        if (!modal) return;

        if (typeof modal.close === "function" && modal.open) {

            modal.close();

        } else {

            modal.hidden = true;

            modal.classList.remove("active", "show", "open");

            modal.setAttribute("aria-hidden", "true");

        }

    }


    document.querySelectorAll("[data-open-target-resume]").forEach(function (button) {

        button.addEventListener("click", function (event) {

            event.preventDefault();

            openTargetResumePopup();

        });

    });


    if (closeModalButton) {

        closeModalButton.addEventListener("click", function () {

            closeTargetResumePopup();

        });

    }


    /* =====================================================
       CLOSE POPUP WHEN CLICKING OUTSIDE
    ===================================================== */

    if (modal) {

        modal.addEventListener("click", function (event) {

            if (event.target === modal) {

                closeTargetResumePopup();

            }

        });

    }


    /* =====================================================
       TARGET RESUME FORM SUBMISSION
    ===================================================== */

    if (targetResumeForm) {

        targetResumeForm.addEventListener("submit", function (event) {

            event.preventDefault();

            const jobTitle = document.getElementById("targetResumeJobTitle");

            const companyName = document.getElementById("targetResumeCompany");

            const jobDescription = document.getElementById("targetResumeDescription");

            const resumeLanguage = document.getElementById("targetResumeLanguage");

            const submitButton = document.getElementById("createTargetResumeBtn");


            if (!jobTitle || !jobDescription || !resumeLanguage) {

                console.error("Required resume fields are missing.");

                return;

            }


            const targetData = {

                job_title: jobTitle.value.trim(),

                company_name: companyName ? companyName.value.trim() : "",

                job_description: jobDescription.value.trim(),

                resume_language: resumeLanguage.value

            };


            if (!targetData.job_title || !targetData.job_description) {

                if (window.RIQ && typeof RIQ.toast === "function") {

                    RIQ.toast(
                        "Please enter the Job Title and Job Description.",
                        "error"
                    );

                }

                return;

            }


            /*
             * Save target information for Resume Builder.
             * This key must match resume.js.
             */

            try {

                sessionStorage.setItem(
                    "resumeiq_pending_target",
                    JSON.stringify(targetData)
                );

            } catch (error) {

                console.error("Unable to save resume target details:", error);

                if (window.RIQ && typeof RIQ.toast === "function") {

                    RIQ.toast(
                        "Unable to save your details. Please try again.",
                        "error"
                    );

                }

                return;

            }


            if (submitButton) {

                submitButton.disabled = true;

                const buttonText = submitButton.querySelector("span");

                if (buttonText) {

                    buttonText.textContent = "Opening Builder...";

                }

            }


            closeTargetResumePopup();


            /*
             * Navigate to Resume Builder.
             * generate=1 triggers automatic Gemini field generation.
             */

            window.location.href = "/resume/builder?flow=target&generate=1";

        });

    }


    /* =====================================================
       CLOSE MOBILE DRAWER WHEN CLICKING NAVIGATION LINKS
    ===================================================== */

    document.querySelectorAll(".nav-link:not([data-open-target-resume])").forEach(function (link) {

        link.addEventListener("click", function () {

            setOpen(false);

        });

    });


    /* =====================================================
       KEYBOARD ESCAPE
    ===================================================== */

    document.addEventListener("keydown", function (event) {

        if (event.key === "Escape") {

            setOpen(false);

        }

    });


    /* =====================================================
       NOTIFICATIONS POPOVER
    ===================================================== */

    const notifBtn = document.getElementById("notifBtn");

    const panel = document.getElementById("notifPanel");


    if (notifBtn && panel) {

        notifBtn.addEventListener("click", function (event) {

            event.stopPropagation();

            panel.hidden = !panel.hidden;

            notifBtn.setAttribute(
                "aria-expanded",
                String(!panel.hidden)
            );

        });


        document.addEventListener("click", function () {

            panel.hidden = true;

            notifBtn.setAttribute("aria-expanded", "false");

        });


        panel.addEventListener("click", function (event) {

            event.stopPropagation();

        });

    }


    /* =====================================================
       GLOBAL PAGE SEARCH
    ===================================================== */

    const form = document.getElementById("globalSearch");


    if (form) {

        form.addEventListener("submit", function (event) {

            event.preventDefault();

            const input = document.getElementById("globalSearchInput");

            if (!input) return;

            const query = input.value.trim().toLowerCase();

            if (!query) return;


            const match = Array.from(
                document.querySelectorAll(".nav-link")
            ).find(function (link) {

                return (
                    link.textContent.toLowerCase().includes(query) &&
                    !link.hasAttribute("data-logout")
                );

            });


            if (match) {

                if (match.hasAttribute("data-open-target-resume")) {

                    openTargetResumePopup();

                } else {

                    window.location.href = match.href;

                }

            } else if (window.RIQ && typeof RIQ.toast === "function") {

                RIQ.toast(
                    "No page matches \u201c" + query + "\u201d.",
                    "error"
                );

            }

        });

    }

})();