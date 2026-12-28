import re
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr

try:
    from .auth import normalize_email
except ImportError:
    from auth import normalize_email


def flag(value):
    return str(value or "").strip().lower() in {"1", "true", "yes", "on"}


def recipient_list(value):
    recipients = []
    for part in re.split(r"[,;\n]+", str(value or "")):
        if not part.strip():
            continue
        email = normalize_email(part)
        if email not in recipients:
            recipients.append(email)
    if not recipients:
        raise ValueError("At least one recipient email is required")
    if len(recipients) > 20:
        raise ValueError("A maximum of 20 recipients is allowed")
    return recipients


def deliver_enquiry(settings, enquiry):
    host = str(settings.get("smtpHost", "")).strip()
    from_email = normalize_email(settings.get("smtpFromEmail", ""))
    recipients = recipient_list(settings.get("smtpRecipients", ""))
    if not host or any(char in host for char in "/\\@\r\n") or any(ord(char) < 32 or ord(char) == 127 for char in host):
        raise ValueError("SMTP host is invalid")
    try:
        port = int(settings.get("smtpPort", 587))
    except (TypeError, ValueError):
        raise ValueError("SMTP port is invalid") from None
    if not 1 <= port <= 65535:
        raise ValueError("SMTP port is invalid")
    use_ssl = flag(settings.get("smtpUseSsl"))
    use_tls = flag(settings.get("smtpUseTls"))
    if use_ssl and use_tls:
        raise ValueError("Use either SSL or STARTTLS, not both")
    from_name = str(settings.get("smtpFromName", "")).strip()
    if any(ord(char) < 32 or ord(char) == 127 for char in from_name):
        raise ValueError("SMTP sender name is invalid")
    username = str(settings.get("smtpUsername", "")).strip()
    password = str(settings.get("smtpPassword", ""))
    if any(ord(char) < 32 or ord(char) == 127 for char in username):
        raise ValueError("SMTP username is invalid")

    message = EmailMessage()
    message["Subject"] = f"[Mysticyber] New enquiry: {enquiry['service']}"
    message["From"] = formataddr((from_name, from_email))
    message["To"] = ", ".join(recipients)
    message["Reply-To"] = enquiry["email"]
    message.set_content(
        "\n".join([
            f"Enquiry ID: {enquiry['id']}",
            f"Name: {enquiry['name']}",
            f"Email: {enquiry['email']}",
            f"Company: {enquiry['company'] or 'Not provided'}",
            f"Service: {enquiry['service']}",
            f"Received: {enquiry['created_at']}",
            "",
            enquiry["message"],
        ])
    )

    server = None
    try:
        if use_ssl:
            server = smtplib.SMTP_SSL(host, port, timeout=15, context=ssl.create_default_context())
        else:
            server = smtplib.SMTP(host, port, timeout=15)
            if use_tls:
                server.starttls(context=ssl.create_default_context())
        if username:
            server.login(username, password)
        failed_recipients = server.send_message(message, from_addr=from_email, to_addrs=recipients)
        if failed_recipients:
            raise RuntimeError("Email delivery failed")
    except Exception as error:
        raise RuntimeError("Email delivery failed") from error
    finally:
        if server is not None:
            try:
                server.quit()
            except Exception:
                pass
