# Local infrastructure

Landing zone for optional local development infrastructure, such as a
Docker Compose setup. Keep local-only secrets out of the repository and
document required environment variables with safe example values.

Azure lab credentials are shared privately within the team (not in Git).
Never commit usernames, passwords, keys or tokens; use `.env` files, which
are ignored by Git.
