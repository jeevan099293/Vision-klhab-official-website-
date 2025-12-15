from datetime import datetime

from pymongo import MongoClient
from werkzeug.security import generate_password_hash
from getpass import getpass


def main():
    """Create an admin user for Vision Klab."""
    print("=== Create Vision Klab Admin User ===")
    username = input("Admin username: ").strip()
    email = input("Admin email: ").strip().lower()
    password = getpass("Admin password: ")

    if not username or not email or not password:
        print("[!] Username, email and password are required.")
        return

    client = MongoClient("mongodb://localhost:27017/")
    db = client["vision_klab"]
    users = db["users"]

    existing = users.find_one({"$or": [{"username": username}, {"email": email}]})
    if existing:
        print("[!] A user with that username or email already exists.")
        print("    Use a different username/email or update this user directly in MongoDB.")
        return

    user = {
        "username": username,
        "email": email,
        "password": generate_password_hash(password),
        "is_admin": True,
        "is_founder": False,
        "role": "admin",
        "created_at": datetime.now(),
        "profile_picture": None,
    }

    result = users.insert_one(user)
    print(f"[✓] Admin user created with id: {result.inserted_id}")
    print("You can now log in on the site with this account and open /admin.")


if __name__ == "__main__":
    main()
