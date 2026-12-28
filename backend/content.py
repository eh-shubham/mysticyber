import re
from pathlib import PurePosixPath
from urllib.parse import unquote, urlsplit

try:
    from .auth import normalize_email
except ImportError:
    from auth import normalize_email

DEFAULT_CONTENT = {
    "settings": {
        "companyName": "Mysticyber Technologies LLP",
        "tagline": "Security that moves at the speed of business.",
        "contactEmail": "",
        "phone": "",
        "address": "Ahmedabad, Gujarat, India",
        "officeHours": "",
        "threatMapEnabled": "1",
        "threatRefreshSeconds": "300",
        "threatMaxEvents": "100",
        "smtpHost": "",
        "smtpPort": "587",
        "smtpUsername": "",
        "smtpPassword": "",
        "smtpFromEmail": "",
        "smtpFromName": "Mysticyber Technologies LLP",
        "smtpRecipients": "",
        "smtpUseTls": "1",
        "smtpUseSsl": "0"
    },
    "services": [
        {
            "id": "service-vapt",
            "title": "Vulnerability Assessment & Penetration Testing",
            "description": "Find and validate weaknesses before attackers can exploit them. Our VAPT services combine automated assessment with manual testing to understand real-world attack paths.",
            "link": "services.html#vapt",
            "tag": "Web applications · APIs · Networks · Cloud",
            "deliverables": [
                "Scoping, reconnaissance, and attack-surface mapping",
                "Automated vulnerability assessment and manual validation",
                "Web, API, network, and cloud penetration testing",
                "Risk-rated findings with business context",
                "Remediation guidance and retesting support"
            ]
        },
        {
            "id": "service-soc",
            "title": "Security Operations Center",
            "description": "Build or improve a centralized security operations capability with monitoring, detection, triage, and response support designed around your environment.",
            "link": "services.html#soc",
            "tag": "Monitoring · Detection · Triage · Response",
            "deliverables": [
                "Security monitoring and log-source onboarding",
                "Use-case development and alert tuning",
                "Alert triage, threat detection, and escalation",
                "Incident response coordination and runbooks",
                "Operational reporting and continuous improvement"
            ]
        },
        {
            "id": "service-grc",
            "title": "Governance, Risk & Compliance",
            "description": "Turn security and regulatory requirements into practical controls, clear ownership, and audit-ready evidence without adding unnecessary bureaucracy.",
            "link": "services.html#grc",
            "tag": "Risk · Policy · Controls · Audit readiness",
            "deliverables": [
                "Cybersecurity risk assessments and treatment plans",
                "Policy, standard, and procedure development",
                "Control mapping and gap analysis",
                "Compliance readiness and audit support",
                "Third-party and vendor risk guidance"
            ]
        },
        {
            "id": "service-it-support",
            "title": "IT Support",
            "description": "Keep essential business technology reliable with responsive support for users, endpoints, networks, and day-to-day IT operations.",
            "link": "services.html#it-support",
            "tag": "Helpdesk · Endpoints · Networks · Operations",
            "deliverables": [
                "User helpdesk and incident support",
                "Endpoint, workstation, and network troubleshooting",
                "Patch and software lifecycle coordination",
                "User access and account support",
                "IT documentation and operational improvement"
            ]
        },
        {
            "id": "service-corporate-training",
            "title": "Corporate Training",
            "description": "Help employees and leaders understand their role in protecting the organization through relevant, practical, and engaging learning.",
            "link": "training.html#corporate",
            "tag": "Awareness · Culture · Leadership · Compliance",
            "deliverables": [
                "Security awareness and phishing recognition",
                "Business risk and security culture",
                "Leadership and governance awareness",
                "Policy, compliance, and acceptable-use training",
                "Custom workshops for your organization"
            ]
        },
        {
            "id": "service-cybersecurity-training",
            "title": "Cybersecurity Training",
            "description": "Develop hands-on skills for IT, engineering, and security teams through role-based learning and practical scenarios.",
            "link": "training.html#cybersecurity",
            "tag": "Fundamentals · Secure coding · Testing · Response",
            "deliverables": [
                "Cybersecurity and network security fundamentals",
                "Secure coding and application security",
                "Vulnerability assessment and penetration testing",
                "Threat analysis, monitoring, and incident response",
                "Role-based security learning paths"
            ]
        },
        {
            "id": "service-dark-web",
            "title": "Dark & Deep Web Monitoring",
            "description": "Monitor ethical, publicly available and dark web sources for leaked credentials, brand mentions, and exposed business data. We do not access illegal marketplaces or engage in hacking.",
            "link": "services.html#dark-web",
            "tag": "Leaked credentials · Brand monitoring · Data exposure",
            "deliverables": [
                "Dark and deep web leaked credential checks",
                "Brand and business data exposure monitoring",
                "Risk-rated alerts and clear reporting",
                "Remediation and security awareness guidance"
            ]
        },
        {
            "id": "service-cloud-security",
            "title": "Cloud Security Assessment",
            "description": "Review cloud configurations, identity access, storage, and network settings to find misconfiguration and exposure risk.",
            "link": "services.html#cloud-security",
            "tag": "IAM · Storage · Network · Configuration",
            "deliverables": [
                "Cloud configuration and access review",
                "Identity and privilege assessment",
                "Storage and network exposure checks",
                "Risk-rated findings and remediation guidance"
            ]
        },
        {
            "id": "service-incident-response",
            "title": "Incident Response",
            "description": "Prepare for security incidents and respond with a clear plan for containment, investigation, and recovery.",
            "link": "services.html#incident-response",
            "tag": "Readiness · Containment · Investigation · Recovery",
            "deliverables": [
                "Incident response planning and readiness",
                "Containment and evidence preservation guidance",
                "Investigation support and impact assessment",
                "Recovery and post-incident improvement"
            ]
        }
    ],
    "partners": [
        {
            "id": "partner-red-white",
            "name": "Red & White Multimedia",
            "url": "https://www.rwskill.edu.in/",
            "logo": "assets/images/partners/red-white.png",
            "description": "Training partner for industry-focused IT, design, animation, AI, business, and cybersecurity programs."
        },
        {
            "id": "partner-skillsphere",
            "name": "SkillSphere Institute",
            "url": "https://www.skillsphereinstitute.in/",
            "logo": "assets/images/partners/skillsphere.png",
            "description": "Training partner for practical technology education, advanced cybersecurity, AI/ML, data science, and project-based learning."
        },
        {
            "id": "partner-careernaksha",
            "name": "CareerNaksha",
            "url": "https://www.careernaksha.com/",
            "logo": "assets/images/partners/careernaksha.png",
            "description": "Training and career-guidance partner focused on counselling, skilling, and career direction."
        }
    ],
    "protected": [
        {
            "id": "protected-hikar",
            "name": "Hikar®",
            "url": "https://hikartech.com/",
            "logo": "assets/images/protected/hikar.png",
            "industry": "Industrial & IIoT",
            "description": "Security for connected industrial systems, IIoT edge devices, and OT/IT environments."
        },
        {
            "id": "protected-fazz",
            "name": "Fazz",
            "url": "https://fazz.com/",
            "logo": "assets/images/protected/fazz.png",
            "industry": "Payments & Fintech",
            "description": "Security for payment APIs, financial data, and cross-border transaction infrastructure."
        },
        {
            "id": "protected-orient-electric",
            "name": "Orient Electric",
            "url": "https://orientelectric.com",
            "logo": "assets/images/protected/orient-electric.png",
            "industry": "Consumer & Commerce",
            "description": "Security for ecommerce storefronts, customer data, and digital commerce operations."
        }
    ],
    "posts": [
        {
            "id": "post-password",
            "title": "What makes a strong password?",
            "category": "Password security",
            "readTime": "1 min read",
            "content": "Use a long password that you do not use anywhere else. A password manager makes it easy to remember."
        },
        {
            "id": "post-phishing",
            "title": "How to avoid phishing messages?",
            "category": "Online safety",
            "readTime": "1 min read",
            "content": "If a message creates pressure or urgency, check the sender first. Open the official website instead of clicking the link."
        },
        {
            "id": "post-updates",
            "title": "Why software updates are important?",
            "category": "Software security",
            "readTime": "1 min read",
            "content": "Updates fix security bugs. Keep your phone, laptop, and apps updated regularly."
        },
        {
            "id": "post-public-wifi",
            "title": "Be careful on public Wi-Fi",
            "category": "Network safety",
            "readTime": "1 min read",
            "content": "Avoid banking or sensitive work on public Wi-Fi. Use a trusted hotspot if it is necessary."
        },
        {
            "id": "post-otp",
            "title": "Never share your OTP",
            "category": "Account security",
            "readTime": "1 min read",
            "content": "OTP is only for your own login. Do not share it with any caller or message."
        },
        {
            "id": "post-backup",
            "title": "Why backups are important?",
            "category": "Data protection",
            "readTime": "1 min read",
            "content": "Backups protect you from ransomware and data loss. Keep important files backed up regularly."
        },
        {
            "id": "post-work-device",
            "title": "Keep personal work away from work devices",
            "category": "Work security",
            "readTime": "1 min read",
            "content": "Avoid personal logins and unknown apps on work devices. Follow your company security rules."
        }
    ],
    "gallery": [
        {
            "id": "gallery-training",
            "title": "Security training",
            "description": "Practical awareness and hands-on learning for teams.",
            "image": "assets/images/gallery/training.svg",
            "alt": "Illustration of a cybersecurity training session"
        },
        {
            "id": "gallery-vapt",
            "title": "VAPT assessment",
            "description": "Finding and validating weaknesses before attackers do.",
            "image": "assets/images/gallery/vapt.svg",
            "alt": "Illustration of vulnerability assessment and penetration testing"
        },
        {
            "id": "gallery-soc",
            "title": "SOC monitoring",
            "description": "Centralized visibility, detection, and response.",
            "image": "assets/images/gallery/soc.svg",
            "alt": "Illustration of a security operations monitoring dashboard"
        },
        {
            "id": "gallery-dark-web",
            "title": "Dark web monitoring",
            "description": "Ethical monitoring for leaked data and brand exposure.",
            "image": "assets/images/gallery/dark-web.svg",
            "alt": "Illustration of defensive dark and deep web monitoring"
        }
    ]
}

COLLECTIONS = {
    "services": {
        "required": ["title", "description", "link"],
        "optional": {"tag": "", "deliverables": []},
        "text_fields": ["title", "description", "link", "tag"]
    },
    "partners": {
        "required": ["name", "url", "logo"],
        "optional": {"description": ""},
        "text_fields": ["name", "url", "logo", "description"]
    },
    "protected": {
        "required": ["name", "url", "logo"],
        "optional": {"industry": "", "description": ""},
        "text_fields": ["name", "url", "logo", "industry", "description"]
    },
    "posts": {
        "required": ["title", "category", "readTime", "content"],
        "optional": {},
        "text_fields": ["title", "category", "readTime", "content"]
    },
    "gallery": {
        "required": ["title", "description", "image", "alt"],
        "optional": {},
        "text_fields": ["title", "description", "image", "alt"]
    }
}

PUBLIC_SETTING_FIELDS = [
    "companyName", "tagline", "contactEmail", "phone", "address", "officeHours",
    "threatMapEnabled", "threatRefreshSeconds", "threatMaxEvents"
]
MAIL_SETTING_FIELDS = [
    "smtpHost", "smtpPort", "smtpUsername", "smtpPassword", "smtpFromEmail",
    "smtpFromName", "smtpRecipients", "smtpUseTls", "smtpUseSsl"
]
SETTING_FIELDS = PUBLIC_SETTING_FIELDS + MAIL_SETTING_FIELDS
THREAT_SETTING_FIELDS = {"threatMapEnabled", "threatRefreshSeconds", "threatMaxEvents"}
MAIL_SETTING_FIELD_SET = set(MAIL_SETTING_FIELDS)


def clean_text(value, field, max_length=5000):
    text = str(value or "").strip()
    if len(text) > max_length:
        raise ValueError(f"{field} is too long")
    return text


def safe_url(value, field, allow_relative=True):
    url = clean_text(value, field, 500)
    message = f"{field} must be an HTTPS URL or a safe relative path"
    if not url:
        raise ValueError(f"{field} is required")
    if "\\" in url or any(ord(char) < 32 or ord(char) == 127 for char in url):
        raise ValueError(message)
    try:
        parts = urlsplit(url)
        hostname = parts.hostname
    except ValueError:
        raise ValueError(message) from None
    if parts.scheme or parts.netloc:
        if parts.scheme.lower() != "https" or not hostname or parts.username or parts.password:
            raise ValueError(message)
        return url
    if not allow_relative or url.startswith("//"):
        raise ValueError(message)
    path = parts.path
    decoded_path = unquote(path)
    if ".." in PurePosixPath(decoded_path).parts:
        raise ValueError(message)
    relative_path = decoded_path[1:] if decoded_path.startswith("/") else decoded_path
    is_public_page = re.fullmatch(r"(index|about|services|training|blog|contact|privacy)\.html", relative_path, re.IGNORECASE)
    if decoded_path == "/" or relative_path.startswith("assets/") or is_public_page:
        return url
    raise ValueError(message)


def clean_item(collection, item, item_id=None):
    if collection not in COLLECTIONS:
        raise ValueError("Unknown collection")
    if not isinstance(item, dict):
        raise ValueError("Item must be an object")
    config = COLLECTIONS[collection]
    cleaned = {"id": item_id or clean_text(item.get("id", ""), "id", 100)}
    for field in config["required"]:
        if field not in item or not str(item.get(field, "")).strip():
            raise ValueError(f"{field} is required")
    for field in config["text_fields"]:
        if field in item:
            cleaned[field] = clean_text(item.get(field), field)
    for field, default in config["optional"].items():
        if field not in cleaned:
            cleaned[field] = default
    if collection == "services":
        deliverables = item.get("deliverables", [])
        if isinstance(deliverables, str):
            deliverables = [line.strip() for line in deliverables.splitlines() if line.strip()]
        if not isinstance(deliverables, list):
            raise ValueError("deliverables must be a list")
        cleaned["deliverables"] = [clean_text(value, "deliverable", 500) for value in deliverables][:20]
        cleaned["link"] = safe_url(cleaned["link"], "link")
    if collection in {"partners", "protected"}:
        cleaned["url"] = safe_url(cleaned["url"], "url", allow_relative=False)
        cleaned["logo"] = safe_url(cleaned["logo"], "logo")
    if collection == "gallery":
        cleaned["image"] = safe_url(cleaned["image"], "image")
    if not cleaned["id"]:
        raise ValueError("id is required")
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,99}", cleaned["id"]):
        raise ValueError("id must contain only letters, numbers, underscores, and hyphens")
    return cleaned


def clean_settings(settings):
    if not isinstance(settings, dict):
        raise ValueError("Settings must be an object")
    cleaned = {}
    for field in SETTING_FIELDS:
        if field == "smtpPassword":
            value = settings.get(field, "")
            value = "" if value is None else str(value)
            if len(value) > 500 or any(char in value for char in "\r\n\x00"):
                raise ValueError("smtpPassword is invalid")
            cleaned[field] = value
            continue
        default = DEFAULT_CONTENT["settings"].get(field, "") if field in THREAT_SETTING_FIELDS or field in MAIL_SETTING_FIELD_SET else ""
        cleaned[field] = clean_text(settings.get(field, default), field, 500)
    email = cleaned["contactEmail"]
    if email and (not re.match(r"^[^\s@]+@[^\s@]+\.[^\s@]+$", email) or re.search(r"[?&#]", email)):
        raise ValueError("contactEmail is invalid")
    if not cleaned["companyName"] or not cleaned["tagline"]:
        raise ValueError("companyName and tagline are required")
    if cleaned["threatMapEnabled"] not in {"0", "1"}:
        raise ValueError("threatMapEnabled must be 0 or 1")
    for field, minimum, maximum in (("threatRefreshSeconds", 5, 300), ("threatMaxEvents", 10, 200)):
        try:
            value = int(cleaned[field])
        except (TypeError, ValueError):
            raise ValueError(f"{field} must be a number") from None
        if not minimum <= value <= maximum:
            raise ValueError(f"{field} must be between {minimum} and {maximum}")
        cleaned[field] = str(value)
    if cleaned["smtpHost"] and (
        any(char in cleaned["smtpHost"] for char in "/\\@")
        or any(char.isspace() or ord(char) < 32 or ord(char) == 127 for char in cleaned["smtpHost"])
    ):
        raise ValueError("smtpHost is invalid")
    try:
        smtp_port = int(cleaned["smtpPort"])
    except (TypeError, ValueError):
        raise ValueError("smtpPort must be a number") from None
    if not 1 <= smtp_port <= 65535:
        raise ValueError("smtpPort must be between 1 and 65535")
    cleaned["smtpPort"] = str(smtp_port)
    for field in ("smtpUsername", "smtpFromName"):
        if any(ord(char) < 32 or ord(char) == 127 for char in cleaned[field]):
            raise ValueError(f"{field} contains invalid characters")
    for field in ("smtpUseTls", "smtpUseSsl"):
        value = cleaned[field].strip().lower()
        if value in {"1", "true", "yes", "on"}:
            cleaned[field] = "1"
        elif value in {"", "0", "false", "no", "off"}:
            cleaned[field] = "0"
        else:
            raise ValueError(f"{field} must be true or false")
    if cleaned["smtpUseTls"] == "1" and cleaned["smtpUseSsl"] == "1":
        raise ValueError("Use either SMTP TLS or SSL, not both")
    if cleaned["smtpFromEmail"]:
        try:
            cleaned["smtpFromEmail"] = normalize_email(cleaned["smtpFromEmail"])
        except ValueError:
            raise ValueError("smtpFromEmail is invalid") from None
    recipients = []
    for part in re.split(r"[,;\n]+", cleaned["smtpRecipients"]):
        if not part.strip():
            continue
        try:
            recipient = normalize_email(part)
        except ValueError:
            raise ValueError("smtpRecipients contains an invalid email") from None
        if recipient not in recipients:
            recipients.append(recipient)
    if len(recipients) > 20:
        raise ValueError("A maximum of 20 recipients is allowed")
    cleaned["smtpRecipients"] = ", ".join(recipients)
    return cleaned
