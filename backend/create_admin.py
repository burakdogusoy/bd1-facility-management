"""
BD1 Facility Management
Secure administrator account creation utility.
"""

from getpass import getpass
from uuid import uuid4

from backend.database import connection
from backend.auth import hash_password


def main():
    print("BD1 - Administrator Setup")
    print("-------------------------")

    email = input("Email address: ").strip().lower()
    full_name = input("Full name: ").strip()

    if (
        not email
        or "@" not in email
        or len(email) > 254
        or not full_name
        or len(full_name) > 200
    ):
        print("Invalid email or full name.")
        return

    password = getpass("Password: ")
    confirmation = getpass("Confirm password: ")

    if password != confirmation:
        print("Passwords do not match.")
        return

    if len(password) < 12 or len(password) > 1024:
        print("Password must contain 12-1024 characters.")
        return

    password_hash = hash_password(password)

    with connection() as conn:
        existing = conn.execute(
            """
            SELECT id FROM users
            WHERE LOWER(email) = LOWER(%s)
            """,
            (email,),
        ).fetchone()

        if existing:
            print("This email is already registered.")
            return

        conn.execute(
            """
            INSERT INTO users (
                id,
                email,
                full_name,
                password_hash,
                role,
                is_active
            )
            VALUES (%s, %s, %s, %s, 'admin', TRUE)
            """,
            (
                uuid4(),
                email,
                full_name,
                password_hash,
            ),
        )

    print("Administrator account created successfully.")


if __name__ == "__main__":
    main()
