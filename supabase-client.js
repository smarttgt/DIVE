window.diveSupabase = window.supabase.createClient(
    window.DIVE_SUPABASE_URL,
    window.DIVE_SUPABASE_PUBLISHABLE_KEY
);

console.log("DIVE Supabase connection initialized");
// DIVE account pop-up controls

const signupButton = document.getElementById("show-signup");
const loginButton = document.getElementById("show-login");

const accountModal = document.getElementById("dive-account-modal");
const closeModalButton = document.getElementById("close-account-modal");

const signupSection = document.getElementById("signup-form");
const loginSection = document.getElementById("login-form");

const accountMessage = document.getElementById("account-message");

signupButton.addEventListener("click", function () {
    accountModal.hidden = false;
    accountModal.style.display = "flex";
    signupSection.hidden = false;
    loginSection.hidden = true;
    accountMessage.textContent = "";
});

loginButton.addEventListener("click", function () {
    accountModal.hidden = false;
    accountModal.style.display = "flex";
    loginSection.hidden = false;
    signupSection.hidden = true;
    accountMessage.textContent = "";
});

closeModalButton.addEventListener("click", function () {
    accountModal.hidden = true;
    accountModal.style.display = "none";
});

// DIVE registration

document.getElementById("dive-signup-form")
.addEventListener("submit", async function (event) {
    event.preventDefault();

    const username = document.getElementById("signup-username")
        .value.trim().toLowerCase();

    const email = document.getElementById("signup-email").value.trim();

    const password = document.getElementById("signup-password").value;

    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
        accountMessage.textContent =
            "Username must be 3–20 characters using letters, numbers or underscores.";
        return;
    }

    accountMessage.textContent = "Creating your account...";

    const { data, error } = await window.diveSupabase.auth.signUp({
        email: email,
        password: password,
        options: {
            data: {
                username: username
            }
        }
    });

    if (error) {
        accountMessage.textContent = error.message;
        return;
    }

    accountMessage.textContent =
        "Registration successful! Check your email to confirm your account.";
});

// DIVE login

document.getElementById("dive-login-form")
.addEventListener("submit", async function (event) {
    event.preventDefault();

    const email = document.getElementById("login-email").value.trim();

    const password = document.getElementById("login-password").value;

    accountMessage.textContent = "Logging in...";

    const { data, error } =
        await window.diveSupabase.auth.signInWithPassword({
            email: email,
            password: password
        });

    if (error) {
        accountMessage.textContent = error.message;
        return;
    }

    accountMessage.textContent = "Welcome back to DIVE!";
});
// DIVE member session management

const diveAccountButtons = document.getElementById("dive-account-buttons");
const diveLoggedInBar = document.getElementById("dive-logged-in-bar");
const diveUserGreeting = document.getElementById("dive-user-greeting");
const diveLogoutButton = document.getElementById("dive-logout-button");
const diveLogoutArea = document.getElementById("dive-logout-area");

function updateDIVEAccountUI(session) {
    const dashboard = document.getElementById("dive-dashboard");
    const dashboardWelcome = document.getElementById("dashboard-welcome");

    if (session && session.user) {
        const username = session.user.user_metadata.username || "Member";

        diveUserGreeting.textContent = "Welcome, " + username;

        diveAccountButtons.hidden = true;
        diveLoggedInBar.hidden = false;
        diveLogoutArea.hidden = false;

        dashboard.hidden = false;
        dashboardWelcome.textContent = "Welcome to your personal DIVE space, " + username + "!";

        accountModal.hidden = true;
        accountModal.style.display = "none";

    } else {
        diveAccountButtons.hidden = false;
        diveLoggedInBar.hidden = true;
        diveLogoutArea.hidden = true;
        dashboard.hidden = true;
    }
}

// Check whether a member is already logged in
window.diveSupabase.auth.getSession().then(({ data, error }) => {
    if (error) {
        console.error("Session check failed:", error.message);
        return;
    }

    updateDIVEAccountUI(data.session);
});

// Keep the interface and portfolio updated when login status changes
window.diveSupabase.auth.onAuthStateChange((event, session) => {
    updateDIVEAccountUI(session);

    if (session && session.user) {
        loadDIVEPortfolio();
    } else {
        const list = document.getElementById("portfolioHoldingsList");
        const emptyMessage = document.getElementById("portfolioEmptyMessage");

        if (list) list.textContent = "";
        if (emptyMessage) {
            emptyMessage.textContent = "Please log in to view your portfolio.";
        }

        document.getElementById("portfolioTotalValue").textContent = "₦0.00";
        document.getElementById("portfolioAmountInvested").textContent = "₦0.00";
        document.getElementById("portfolioProfitLoss").textContent = "₦0.00";
    }
});
// Log out
diveLogoutButton.addEventListener("click", async function () {
    const { error } = await window.diveSupabase.auth.signOut();

    if (error) {
        alert(error.message);
    }
});

// DIVE PORTFOLIO: ADD STOCK
let pendingPortfolioSubmissionKey = null;
const addStockForm = document.getElementById("addStockForm");

if (addStockForm) {
    addStockForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const message = document.getElementById("portfolioFormMessage");
        const button = document.getElementById("savePortfolioStock");

        message.textContent = "Checking your account...";
        button.disabled = true;

        try {
            const { data, error } =
                await window.diveSupabase.auth.getSession();

            if (error) throw error;

            const user = data.session?.user;

            if (!user) {
                message.textContent = "Please log in to save your holdings.";
                return;
            }

            const { data: membership, error: memberError } =
                await window.diveSupabase
                    .from("memberships")
                    .select("plan,status,expires_at")
                    .eq("user_id", user.id)
                    .maybeSingle();

            if (memberError) throw memberError;

            const premium = membership &&
                membership.plan === "premium" &&
                membership.status === "active" &&
                (!membership.expires_at ||
                 new Date(membership.expires_at) > new Date());

            if (!premium) {
                message.textContent =
                    "Saving holdings is available to Premium members.";
                return;
            }

            const symbol = document.getElementById("portfolioStockSymbol").value.trim().toUpperCase();
            const shares = Number(document.getElementById("portfolioShares").value);
            const price = Number(document.getElementById("portfolioPurchasePrice").value);
            const date = document.getElementById("portfolioPurchaseDate").value;

            if (!pendingPortfolioSubmissionKey) {
    pendingPortfolioSubmissionKey = crypto.randomUUID();
}
            const { error: saveError } =
                await window.diveSupabase
                    .from("portfolio_holdings")
                    .insert({
    user_id: user.id,
    symbol: symbol,
    company_name: symbol,
    shares: shares,
    purchase_price: price,
    purchase_date: date,
    submission_key: pendingPortfolioSubmissionKey
});
                   
            if (saveError) throw saveError;

            message.textContent = "Stock saved successfully!";
            pendingPortfolioSubmissionKey = null;
            await loadDIVEPortfolio();
            addStockForm.reset();

            document.getElementById("portfolioPurchaseTotal").textContent =
                "Total Purchase Amount: ₦0.00";

        } catch (error) {
    console.error("Portfolio error:", error);

    if (pendingPortfolioSubmissionKey) {
        const { data: existing, error: checkError } =
            await window.diveSupabase
                .from("portfolio_holdings")
                .select("id")
                .eq("submission_key", pendingPortfolioSubmissionKey)
                .maybeSingle();

        if (!checkError && existing) {
            message.textContent = "Stock saved successfully!";
            pendingPortfolioSubmissionKey = null;
            addStockForm.reset();
            await loadDIVEPortfolio();
        } else {
            message.textContent = "Unable to confirm the save. Please retry.";
        }
    } else {
        message.textContent = "Error: " + error.message;
    }
}finally {
            button.disabled = false;
        }
    });
}
// DIVE PORTFOLIO: LOAD SAVED HOLDINGS AND LIVE VALUES
async function loadDIVEPortfolio() {
    const list = document.getElementById("portfolioHoldingsList");
    const emptyMessage = document.getElementById("portfolioEmptyMessage");

    if (!list || !emptyMessage) return;

    list.textContent = "Loading your portfolio...";
    emptyMessage.textContent = "";

    try {
        const { data: sessionData, error: sessionError } =
            await window.diveSupabase.auth.getSession();

        if (sessionError) throw sessionError;

        const user = sessionData.session?.user;

        if (!user) {
            list.textContent = "";
            emptyMessage.textContent = "Please log in to view your portfolio.";
            return;
        }

        const { data: holdings, error: holdingsError } =
            await window.diveSupabase
                .from("portfolio_holdings")
             .select("id, symbol, company_name, shares, purchase_price, purchase_date")
                .eq("user_id", user.id)
                .order("purchase_date", { ascending: false });

        if (holdingsError) throw holdingsError;

        list.textContent = "";

        if (!holdings || holdings.length === 0) {
            emptyMessage.textContent = "No holdings saved yet.";

            document.getElementById("portfolioTotalValue").textContent = "₦0.00";
            document.getElementById("portfolioAmountInvested").textContent = "₦0.00";
            document.getElementById("portfolioProfitLoss").textContent = "₦0.00";
            return;
        }

        let totalInvested = 0;
        let totalPortfolioValue = 0;

        for (const holding of holdings) {
            const shares = Number(holding.shares);
            const purchasePrice = Number(holding.purchase_price);
            const invested = shares * purchasePrice;

            totalInvested += invested;

            const item = document.createElement("li");
            item.textContent = `${holding.symbol}:`;
list.appendChild(item);

            try {
                const response = await fetch(
                    "https://dive-backend-4l7e.onrender.com/companies?search=" +
                    encodeURIComponent(holding.symbol)
                );

                if (!response.ok) {
                    throw new Error("Market data unavailable");
                }

                const result = await response.json();
                const companies = result.data?.data || [];

                const company = companies.find(function(stock) {
                    return stock.symbol.toUpperCase() ===
                        holding.symbol.toUpperCase();
                });

                if (!company || company.price == null) {
                    throw new Error("Current price unavailable");
                }

                const currentPrice = Number(company.price);
                const currentValue = shares * currentPrice;
                const profitLoss = currentValue - invested;
                const holdingReturn = invested > 0
    ? (profitLoss / invested) * 100
    : 0;

                totalPortfolioValue += currentValue;

                const details = document.createElement("span");

details.textContent =
    `${holding.symbol} (${holding.company_name}): ` +
    `${shares} shares | Bought at ₦${purchasePrice.toLocaleString("en-NG")} | ` +
    `Current price ₦${currentPrice.toLocaleString("en-NG")} | ` +
    `Invested ₦${invested.toLocaleString("en-NG")} | ` +
    `Current value ₦${currentValue.toLocaleString("en-NG")} | ` +
    `${profitLoss >= 0 ? "Profit" : "Loss"}: ₦${Math.abs(profitLoss).toLocaleString("en-NG")} | ` +
    `Return: ${holdingReturn >= 0 ? "+" : ""}${holdingReturn.toFixed(2)}%`;

item.appendChild(details);
const editButton = document.createElement("button");
editButton.type = "button";
editButton.textContent = "Edit";
editButton.style.marginLeft = "10px";

editButton.addEventListener("click", function () {
    const newShares = prompt(
        "Enter the corrected number of shares:",
        holding.shares
    );

    if (newShares === null) return;

    const newPrice = prompt(
        "Enter the corrected purchase price:",
        holding.purchase_price
    );

    if (newPrice === null) return;

    const newDate = prompt(
        "Enter the purchase date (YYYY-MM-DD):",
        holding.purchase_date
    );

    if (newDate === null) return;

    updateDIVEHolding(
        holding.id,
        user.id,
        newShares,
        newPrice,
        newDate
    );
});

const deleteButton = document.createElement("button");
deleteButton.type = "button";
deleteButton.textContent = "Delete";
deleteButton.style.marginLeft = "10px";

deleteButton.addEventListener("click", async function () {
    const confirmed = confirm(
        `Are you sure you want to delete this ${holding.symbol} holding?`
    );

    if (!confirmed) return;

    deleteButton.disabled = true;
    deleteButton.textContent = "Deleting...";

    try {
        const { error } = await window.diveSupabase
            .from("portfolio_holdings")
            .delete()
            .eq("id", holding.id)
            .eq("user_id", user.id);

        if (error) throw error;

        await loadDIVEPortfolio();

    } catch (error) {
        console.error("Delete holding error:", error);
        alert("Unable to delete holding: " + error.message);
        deleteButton.disabled = false;
        deleteButton.textContent = "Delete";
    }
});

item.appendChild(editButton);
item.appendChild(deleteButton);

           } catch (error) {
    console.error("Load holding error:", holding.symbol, error);

    item.textContent = `${holding.symbol}: ${error.message}`;

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "Delete";

    deleteButton.addEventListener("click", async function () {
        if (!confirm(`Delete this ${holding.symbol} holding?`)) return;

        deleteButton.disabled = true;

        try {
            const { error: deleteError } = await window.diveSupabase
                .from("portfolio_holdings")
                .delete()
                .eq("id", holding.id)
                .eq("user_id", user.id);

            if (deleteError) throw deleteError;

            await loadDIVEPortfolio();
        } catch (deleteError) {
            alert("Unable to delete: " + deleteError.message);
            deleteButton.disabled = false;
        }
    });

    item.appendChild(deleteButton);
}
        }

        const totalProfitLoss = totalPortfolioValue - totalInvested;

        document.getElementById("portfolioAmountInvested").textContent =
            "₦" + totalInvested.toLocaleString("en-NG", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            });

        document.getElementById("portfolioTotalValue").textContent =
            "₦" + totalPortfolioValue.toLocaleString("en-NG", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            });

        document.getElementById("portfolioProfitLoss").textContent =
            (totalProfitLoss >= 0 ? "+" : "-") +
            "₦" + Math.abs(totalProfitLoss).toLocaleString("en-NG", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            });

        const returnPercentage = totalInvested > 0
            ? (totalProfitLoss / totalInvested) * 100
            : 0;

        console.log("DIVE portfolio return:", returnPercentage.toFixed(2) + "%");

        emptyMessage.textContent = "";

    } catch (error) {
        console.error("Load portfolio error:", error);
        list.textContent = "";
        emptyMessage.textContent = "Error loading portfolio: " + error.message;
    }
}
// DIVE PORTFOLIO: UPDATE A HOLDING
async function updateDIVEHolding(id, userId, newShares, newPrice, newDate) {
    const shares = Number(newShares);
    const price = Number(newPrice);

    if (!Number.isInteger(shares) || shares <= 0) {
        alert("Please enter a valid whole number of shares.");
        return;
    }

    if (!Number.isFinite(price) || price <= 0) {
        alert("Please enter a valid purchase price.");
        return;
    }

    if (!newDate || !/^\d{4}-\d{2}-\d{2}$/.test(newDate)) {
        alert("Please enter a valid purchase date in YYYY-MM-DD format.");
        return;
    }

    try {
        const { error } = await window.diveSupabase
            .from("portfolio_holdings")
            .update({
                shares: shares,
                purchase_price: price,
                purchase_date: newDate
            })
            .eq("id", id)
            .eq("user_id", userId);

        if (error) throw error;

        alert("Holding updated successfully!");

        await loadDIVEPortfolio();

    } catch (error) {
        console.error("Update holding error:", error);
        alert("Unable to update holding: " + error.message);
    }
}