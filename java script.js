
const CONFIG = {
  SPREADSHEET_ID: "PASTE_YOUR_GOOGLE_SHEET_ID_HERE",
  EMAIL: "benchmark045@gmail.com"
};

const HEADERS = [
  "Timestamp", "Form Type", "Name", "Email", "Phone",
  "Service", "Subject", "Feedback Type", "Reference", "Message"
];

function doGet() {
  return json({
    success: true,
    message: "Benchmark Bizcon LLP backend is running."
  });
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);

    const type = String(data.formType || "").toLowerCase();
    if (!["enquiry", "feedback"].includes(type)) {
      throw new Error("Invalid form type.");
    }

    const name = String(data.name || "").trim();
    const email = String(data.email || "").trim();
    const message = String(data.message || "").trim();

    if (!name || !email || !message) {
      throw new Error("Name, email and message are required.");
    }

    const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    const tabName = type === "enquiry" ? "Enquiries" : "Feedback";
    let sheet = ss.getSheetByName(tabName);

    if (!sheet) {
      sheet = ss.insertSheet(tabName);
    }

    if (sheet.getLastRow() === 0) {
      sheet.appendRow(HEADERS);
      sheet.setFrozenRows(1);
    }

    const values = [
      new Date(),
      type === "enquiry" ? "Enquiry" : "Feedback / Complaint",
      name,
      email,
      data.phone || "",
      data.service || "",
      data.subject || "",
      data.feedbackType || "",
      data.reference || "",
      message
    ];

    sheet.appendRow(values);

    const subject = type === "enquiry"
      ? "New Website Enquiry - Benchmark Bizcon LLP"
      : "New Website Feedback - Benchmark Bizcon LLP";

    const body =
      "New website submission received.\n\n" +
      "Name: " + name + "\n" +
      "Email: " + email + "\n" +
      "Phone: " + (data.phone || "Not provided") + "\n" +
      "Service: " + (data.service || "Not provided") + "\n" +
      "Subject: " + (data.subject || "Not provided") + "\n" +
      "Feedback Type: " + (data.feedbackType || "Not applicable") + "\n" +
      "Reference: " + (data.reference || "Not provided") + "\n\n" +
      "Message:\n" + message;

    MailApp.sendEmail(CONFIG.EMAIL, subject, body);

    return json({
      success: true,
      message: "Submission received successfully."
    });

  } catch (error) {
    return json({
      success: false,
      message: error.message
    });
  }
}

function json(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}


// Replace this with your actual ORDS endpoint.
// Copy the URL from your published ORDS module.

const API_BASE =
  "https://YOUR-ORDS-HOST/ords/benchmarkbizcon/benchmark/";

async function loadServices() {
    const response = await fetch(
        API_BASE + "services/",
        {
            method: "GET",
            headers: {
                "Accept": "application/json"
            }
        }
    );

    if (!response.ok) {
        throw new Error("Unable to load services");
    }

    const result = await response.json();

    const services = result.items || [];

    const container =
        document.getElementById("services-list");

    container.innerHTML = "";

    services.forEach(service => {
        const card = document.createElement("div");
        card.className = "service-card";

        const heading = document.createElement("h3");
        heading.textContent = service.service_name;

        const description = document.createElement("p");
        description.textContent = service.description || "";

        card.append(heading, description);
        container.appendChild(card);
    });
}

loadServices().catch(error => {
    console.error(error);
});
