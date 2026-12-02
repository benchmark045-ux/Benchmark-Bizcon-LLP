require("dotenv").config();

const express = require("express");
const rateLimit = require("express-rate-limit");
const helmet = require("helmet");
const nodemailer = require("nodemailer");
const path = require("node:path");

const app = express();
const port = Number(process.env.PORT || 3000);
const requiredEnvironment = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "MAIL_TO"];
const missingEnvironment = requiredEnvironment.filter((key) => !process.env[key]);
const smtpPort = Number(process.env.SMTP_PORT);
const googleAppsScriptUrl = process.env.GOOGLE_APPS_SCRIPT_URL || "";
const googleAppsScriptToken = process.env.GOOGLE_APPS_SCRIPT_TOKEN || "";
const smtpConfigurationValid =
  missingEnvironment.length === 0 &&
  Number.isInteger(smtpPort) &&
  smtpPort >= 1 &&
  smtpPort <= 65535;
const googleSheetsConfigurationValid =
  isGoogleAppsScriptUrl(googleAppsScriptUrl) &&
  googleAppsScriptToken.length >= 32 &&
  !googleAppsScriptToken.startsWith("replace-");
const emailTransport = smtpConfigurationValid
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    })
  : null;

function isGoogleAppsScriptUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      url.hostname === "script.google.com" &&
      /^\/macros\/s\/[^/]+\/exec$/.test(url.pathname) &&
      !url.search &&
      !url.hash;
  } catch {
    return false;
  }
}

async function saveToGoogleSheet(submission) {
  const url = new URL(googleAppsScriptUrl);
  url.searchParams.set("token", googleAppsScriptToken);

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(submission),
    signal: AbortSignal.timeout(10000),
  });

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("Google Apps Script returned an invalid response (HTTP " + response.status + ").");
  }

  if (!response.ok || !result || result.success !== true) {
    const message = result && typeof result.error === "string"
      ? result.error
      : "Google Sheets did not confirm the save.";
    throw new Error(message);
  }
}

const services = [
  "Wealth Management",
  "Mutual Funds & Investments",
  "Stock Market & Demat Accounts",
  "Image Building",
  "Liaisoning Services",
  "Real Estate",
  "Event Management Consultancy",
  "Other Enquiry",
];
const feedbackTypes = ["Feedback", "Suggestion", "Complaint"];
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^\+?[0-9()\s-]{7,20}$/;

app.disable("x-powered-by");
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      "default-src": ["'self'"],
      "connect-src": ["'self'"],
      "font-src": ["'self'", "https://fonts.gstatic.com"],
      "form-action": ["'self'"],
      "img-src": ["'self'", "data:", "https://images.unsplash.com"],
      "object-src": ["'none'"],
      "script-src": ["'self'"],
      "style-src": ["'self'", "https://fonts.googleapis.com"],
    },
  },
}));
app.use(express.json({ limit: "12kb" }));

app.get("/", (request, response) => {
  response.sendFile(path.join(__dirname, "index.html"));
});
app.get("/styles.css", (request, response) => {
  response.sendFile(path.join(__dirname, "styles.css"));
});
app.get("/script.js", (request, response) => {
  response.sendFile(path.join(__dirname, "script.js"));
});
app.use("/images", express.static(path.join(__dirname, "images")));
app.get("/api/health", (request, response) => {
  response.json({
    status: "ok",
    emailConfigured: Boolean(emailTransport),
    spreadsheetConfigured: googleSheetsConfigurationValid,
    contactConfigured: Boolean(emailTransport) && googleSheetsConfigurationValid,
  });
});

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many submissions. Please try again in 15 minutes." },
});

app.post("/api/contact", contactLimiter, async (request, response) => {
  if (!emailTransport || !googleSheetsConfigurationValid) {
    return response.status(503).json({
      error: "Form delivery is not fully configured yet. Please contact benchmark045@gmail.com.",
    });
  }

  const body = request.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return response.status(400).json({ error: "Please submit a valid form." });
  }
  for (const field of ["website", "phone", "service", "type", "reference", "company", "city", "preferred_contact"]) {
    if (body[field] !== undefined && typeof body[field] !== "string") {
      return response.status(400).json({ error: "Please submit a valid form." });
    }
  }
  if (body.website && body.website.trim()) {
    return response.status(400).json({ error: "Please submit a valid form." });
  }

  const formType = body.formType;
  if (formType !== "query" && formType !== "feedback") {
    return response.status(400).json({ error: "Select a valid form type." });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const service = typeof body.service === "string" ? body.service.trim() : "";
  const company = typeof body.company === "string" ? body.company.trim() : "";
  const city = typeof body.city === "string" ? body.city.trim() : "";
  const preferredContact = typeof body.preferred_contact === "string" ? body.preferred_contact.trim() : "";

  if (!name || name.length > 100) {
    return response.status(400).json({ error: "Enter your name (up to 100 characters)." });
  }
  if (!email || email.length > 254 || !emailPattern.test(email)) {
    return response.status(400).json({ error: "Enter a valid email address." });
  }
  if ((formType === "query" && !phone) || (phone && !phonePattern.test(phone))) {
    return response.status(400).json({ error: "Enter a valid phone number." });
  }
  if (company.length > 150 || city.length > 100) {
    return response.status(400).json({ error: "Company must be 150 characters or fewer and city 100 characters or fewer." });
  }
  if (preferredContact && !["Email", "Phone", "WhatsApp"].includes(preferredContact)) {
    return response.status(400).json({ error: "Select a valid preferred contact method." });
  }
  if (!message || message.length > 5000) {
    return response.status(400).json({ error: "Enter a message of up to 5,000 characters." });
  }

  let subject;
  let emailText;
  let feedbackType = "";
  let reference = "";
  if (formType === "query") {
    if (!services.includes(service)) {
      return response.status(400).json({ error: "Select a valid service." });
    }

    subject = "Website Enquiry - " + service;
    emailText = [
      "NEW WEBSITE ENQUIRY",
      "",
      "Name: " + name,
      "Email: " + email,
      "Phone: " + phone,
      "Company / Organization: " + (company || "Not provided"),
      "City: " + (city || "Not provided"),
      "Preferred Contact Method: " + (preferredContact || "No preference"),
      "Service: " + service,
      "Query: " + message,
    ].join("\n");
  } else {
    feedbackType = typeof body.type === "string" ? body.type.trim() : "";
    reference = typeof body.reference === "string" ? body.reference.trim() : "";

    if (!feedbackTypes.includes(feedbackType)) {
      return response.status(400).json({ error: "Select a valid feedback type." });
    }
    if (service && !services.includes(service) && service !== "Other") {
      return response.status(400).json({ error: "Select a valid service." });
    }
    if (reference.length > 100) {
      return response.status(400).json({ error: "The reference number must be 100 characters or fewer." });
    }

    subject = "Website " + feedbackType + " - Benchmark Bizcon LLP";
    emailText = [
      "NEW FEEDBACK / COMPLAINT",
      "",
      "Name: " + name,
      "Email: " + email,
      "Phone: " + (phone || "Not provided"),
      "Company / Organization: " + (company || "Not provided"),
      "City: " + (city || "Not provided"),
      "Preferred Contact Method: " + (preferredContact || "No preference"),
      "Type: " + feedbackType,
      "Service: " + (service || "Not specified"),
      "Reference: " + (reference || "Not provided"),
      "Message: " + message,
    ].join("\n");
  }

  const submission = {
    formType,
    name,
    email,
    phone,
    company,
    city,
    preferred_contact: preferredContact,
    service,
    type: feedbackType,
    reference,
    message,
  };
  const deliveries = await Promise.allSettled([
    emailTransport.sendMail({
      from: {
        name: "Benchmark Bizcon LLP Website",
        address: process.env.SMTP_USER,
      },
      to: process.env.MAIL_TO,
      replyTo: email,
      subject,
      text: emailText,
    }),
    saveToGoogleSheet(submission),
  ]);

  const failedDeliveries = deliveries
    .map((delivery, index) => ({ delivery, name: index === 0 ? "Email" : "Google Sheets" }))
    .filter(({ delivery }) => delivery.status === "rejected");

  if (failedDeliveries.length > 0) {
    failedDeliveries.forEach(({ delivery, name }) => {
      const message = delivery.reason instanceof Error
        ? delivery.reason.message
        : "Unknown delivery error.";
      const safeMessage = message.split(googleAppsScriptToken).join("[redacted]");
      console.error(name + " delivery failed:", safeMessage);
    });
    return response.status(502).json({
      error: "We couldn't confirm both email and spreadsheet delivery. Please contact us before retrying to avoid duplicate submissions.",
    });
  }

  return response.status(201).json({ message: "Thank you. Your message has been emailed and saved." });
});

app.use((error, request, response, next) => {
  if (error.type === "entity.too.large") {
    return response.status(413).json({ error: "The submitted form is too large." });
  }
  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return response.status(400).json({ error: "Please submit valid JSON." });
  }

  console.error("Unhandled server error:", error);
  return response.status(500).json({ error: "An unexpected server error occurred." });
});

app.listen(port, () => {
  console.log("Benchmark Bizcon site and contact API listening on port " + port);
});
