/* =====================================
   SAFETEXT 8.0
   ADVANCED LOCAL RISK ENGINE
===================================== */

function analyzeWithLocalEngine(message, messageType = "text") {
    const text = String(message || "").toLowerCase();
    let score = 0;

    const reasons = [];
    const recommendations = [];
    const detectedLinks = [];
    const appliedRules = new Set();

    // Add each rule only once
    function addRisk(points, reason, id) {
        if (appliedRules.has(id)) return;
        appliedRules.add(id);
        score += points;
        reasons.push(reason);
    }

    // 1. Urgency and pressure
    const urgency = [
        /\burgent\b/,
        /\bimmediately\b/,
        /\bright now\b/,
        /\bact now\b/,
        /\bact fast\b/,
        /\blimited time\b/,
        /\bfinal warning\b/,
        /\bwithin \d+ (hours?|minutes?)\b/,
        /\baccount (suspended|blocked|compromised)\b/
    ];

    if (urgency.some(p => p.test(text))) {
        addRisk(15, "Urgent or pressure-based language detected.", "urgency");
    }

    // 2. Password and sensitive information
    const sensitive = [
        /\b(send|share|give|provide|enter|submit)\b.{0,45}\b(otp|password|pin|cvv|card details|bank details)\b/,
        /\b(otp|password|pin|cvv)\b.{0,35}\b(required|needed|verify|confirm|send|share)\b/,
        /\bnet banking credentials\b/,
        /\bsecurity code\b/
    ];

    if (sensitive.some(p => p.test(text))) {
        addRisk(35, "A request for sensitive authentication or financial information was detected.", "sensitive");
    }

    // 3. Financial scam
    const financial = [
        /\byou (have )?won\b/,
        /\bclaim (your )?(prize|reward|money)\b/,
        /\bfree money\b/,
        /\bcash reward\b/,
        /\bguaranteed returns\b/,
        /\bdouble your money\b/,
        /\bselected as (a )?winner\b/,
        /\bpay (a )?(processing|registration) fee\b/,
        /\bpay to receive (your )?(prize|reward)\b/
    ];

    if (financial.some(p => p.test(text))) {
        addRisk(25, "Possible prize, reward or financial scam language detected.", "financial");
    }

    // 4. Account verification
    const verification = [
        /\bverify your account\b/,
        /\baccount verification\b/,
        /\bconfirm your identity\b/,
        /\bupdate your kyc\b/,
        /\bkyc update\b/,
        /\brestore your account\b/,
        /\breactivate your account\b/
    ];

    if (verification.some(p => p.test(text))) {
        addRisk(18, "Account verification or identity confirmation language detected.", "verification");
    }

    // 5. Threats
    const threats = [
        /\blegal action\b/,
        /\bpolice case\b/,
        /\byou will be arrested\b/,
        /\baccount will be closed\b/,
        /\bpermanent suspension\b/,
        /\bimmediate termination\b/
    ];

    if (threats.some(p => p.test(text))) {
        addRisk(20, "Threatening or intimidating language detected.", "threats");
    }

    // 6. Impersonation
    const impersonation = [
        /\bwe are from your bank\b/,
        /\bthis is your bank\b/,
        /\bofficial support team\b/,
        /\bgovernment refund\b/,
        /\btax department refund\b/,
        /\bcustomer care representative\b/,
        /\baccount security department\b/
    ];

    if (impersonation.some(p => p.test(text))) {
        addRisk(18, "Possible organization or authority impersonation detected.", "impersonation");
    }

    // 7. URL extraction
    const urlPattern = /(?:https?:\/\/|www\.)[^\s<>"']+/gi;
    const urls = [...new Set(text.match(urlPattern) || [])];

    const shorteners = [
        "bit.ly", "tinyurl.com", "t.co",
        "is.gd", "cutt.ly", "rb.gy",
        "shorturl.at"
    ];

    urls.forEach(rawUrl => {
        let url = rawUrl.replace(/[),.!?;]+$/, "");

        if (url.startsWith("www.")) {
            url = "https://" + url;
        }

        try {
            const parsed = new URL(url);
            const host = parsed.hostname.toLowerCase();

            detectedLinks.push({
                url,
                hostname: host,
                status: "Analyzed locally"
            });

            // Direct IP address
            if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
                addRisk(25, "URL uses a direct IP address instead of a normal domain.", "ip");
            }

            // HTTP instead of HTTPS
            if (parsed.protocol !== "https:") {
                addRisk(10, "URL does not use HTTPS.", "http");
            }

            // Hidden credentials
            if (parsed.username || parsed.password) {
                addRisk(30, "URL contains embedded login credentials.", "url-credentials");
            }

            // Shortened URL
            if (shorteners.some(d => host === d || host.endsWith("." + d))) {
                addRisk(18, "A shortened URL hides its final destination.", "shortener");
            }

            // Punycode domain
            if (host.includes("xn--")) {
                addRisk(20, "URL contains a punycode domain requiring extra inspection.", "punycode");
            }

            // Unusually long URL
            if (url.length > 150) {
                addRisk(8, "An unusually long URL was detected.", "long-url");
            }

            // Suspicious URL words
            if (/(login|verify|password|banking|payment|credential)/i.test(parsed.pathname)) {
                addRisk(10, "URL path contains login, verification or payment-related words.", "url-path");
            }

            // Many subdomains
            if (host.split(".").length >= 5) {
                addRisk(12, "URL has an unusually complex subdomain structure.", "subdomains");
            }

        } catch {
            addRisk(15, "A URL with an invalid format was detected.", "invalid-url");
            detectedLinks.push({ url, status: "Invalid URL format" });
        }
    });

    // 8. Suspicious call to action
    if (
        /\b(click|open|visit)\b.{0,35}\b(link|here|button)\b/.test(text) &&
        urls.length > 0
    ) {
        addRisk(10, "The message pressures the reader to open an included link.", "click-pressure");
    }

    // 9. Recommendations
    recommendations.push(
        "Never share OTPs, passwords, PINs or banking credentials."
    );

    recommendations.push(
        "Verify unexpected messages using an independently obtained official contact."
    );

    if (urls.length > 0) {
        recommendations.push(
            "Check the exact website domain before opening any link."
        );
        recommendations.push(
            "Do not enter personal information on an unverified website."
        );
        recommendations.push(
            "This engine does not check live website reputation."
        );
    }

    if (appliedRules.has("urgency")) {
        recommendations.push(
            "Do not let urgent language pressure you into acting quickly."
        );
    }

    if (appliedRules.has("financial")) {
        recommendations.push(
            "Verify unexpected prizes and financial offers independently."
        );
    }

    if (appliedRules.has("impersonation")) {
        recommendations.push(
            "Contact the organization through its official website or app."
        );
    }

    if (reasons.length === 0) {
        reasons.push("No known suspicious patterns were detected by the local rules.");
    }

    // 10. Risk classification
    score = Math.min(100, score);

    let riskLevel = "LOW";
    let summary = "Few known suspicious indicators were detected. This does not guarantee safety.";

    if (score >= 60) {
        riskLevel = "HIGH";
        summary = "Serious or multiple suspicious indicators were detected. Do not interact until independently verified.";
    } else if (score >= 25) {
        riskLevel = "MEDIUM";
        summary = "Some suspicious indicators were detected. Verify the sender and links before taking action.";
    }

    return {
        riskLevel,
        riskScore: score,
        summary,
        reasons,
        recommendations,
        messageType,
        detectedLinks,
        analysisEngine: "SafeText Advanced Local Detection Engine 8.0",
        disclaimer: "Rule-based analysis only. Scores are indicators, not probabilities. A LOW result does not guarantee safety."
    };
}

module.exports = { analyzeWithLocalEngine };