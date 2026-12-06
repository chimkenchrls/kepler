data "google_project" "this" {
  project_id = var.project_id
}

# Turn on the Google APIs the project uses.
resource "google_project_service" "apis" {
  for_each = toset([
    "run.googleapis.com",
    "artifactregistry.googleapis.com",
    "cloudbuild.googleapis.com",
    "secretmanager.googleapis.com",
    "firestore.googleapis.com",
    "billingbudgets.googleapis.com",
    "iam.googleapis.com",
    "playintegrity.googleapis.com",
  ])
  service            = each.key
  disable_on_destroy = false
}

# Where the server's container images are stored.
resource "google_artifact_registry_repository" "kepler" {
  repository_id = "kepler"
  location      = var.region
  format        = "DOCKER"
  depends_on    = [google_project_service.apis]
}

# The identity the server runs as.
resource "google_service_account" "orbi" {
  account_id   = "orbi-server"
  display_name = "Orbi server"
  depends_on   = [google_project_service.apis] # a fresh project needs the IAM API on first
}

# The Gemini key's home. The key itself is added by scripts/put-gemini-key.sh, never here.
resource "google_secret_manager_secret" "gemini" {
  secret_id = "gemini-api-key"
  replication {
    auto {}
  }
  depends_on = [google_project_service.apis]
}

resource "google_secret_manager_secret_iam_member" "orbi_reads_key" {
  secret_id = google_secret_manager_secret.gemini.id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.orbi.email}"
}

resource "google_firestore_database" "default" {
  name        = "(default)"
  location_id = var.region
  type        = "FIRESTORE_NATIVE"
  depends_on  = [google_project_service.apis]
}

resource "google_project_iam_member" "orbi_uses_firestore" {
  project = var.project_id
  role    = "roles/datastore.user"
  member  = "serviceAccount:${google_service_account.orbi.email}"
}

# Old usage counters delete themselves once their `expires` time passes.
resource "google_firestore_field" "counts_expires" {
  database   = google_firestore_database.default.name
  collection = "counts"
  field      = "expires"
  ttl_config {}
}

resource "google_cloud_run_v2_service" "orbi" {
  name                = "orbi"
  location            = var.region
  deletion_protection = false

  template {
    service_account = google_service_account.orbi.email

    scaling {
      min_instance_count = 0
      max_instance_count = 2
    }

    containers {
      image = var.image

      env {
        name  = "GEMINI_MODEL"
        value = "gemini-3.5-flash-lite"
      }
      # Signing certificates (base64url SHA-256), comma-separated. Google Play's gets added here in project 3.
      env {
        name  = "ORBI_APP_CERTS"
        value = "esPnRuRGsyn6XuGip9eekKMVACdhlQiQ_iQhQiIOAV4"
      }
      env {
        name = "GEMINI_API_KEY"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.gemini.secret_id
            version = "latest"
          }
        }
      }
    }
  }

  depends_on = [
    google_project_service.apis,
    google_secret_manager_secret_iam_member.orbi_reads_key,
    google_project_iam_member.orbi_uses_firestore,
  ]
}

# The app has no login, so Cloud Run lets anyone in. The server itself checks a Play Integrity token and refuses anything but the real app.
resource "google_cloud_run_v2_service_iam_member" "public" {
  name     = google_cloud_run_v2_service.orbi.name
  location = google_cloud_run_v2_service.orbi.location
  role     = "roles/run.invoker"
  member   = "allUsers"
}

# Emails the billing contacts at 50%, 90% and 100% of the monthly budget.
resource "google_billing_budget" "monthly" {
  billing_account = var.billing_account
  display_name    = "Kepler monthly budget"

  budget_filter {
    projects = ["projects/${data.google_project.this.number}"]
  }

  amount {
    specified_amount {
      currency_code = var.budget_currency
      units         = tostring(var.budget_amount)
    }
  }

  threshold_rules { threshold_percent = 0.5 }
  threshold_rules { threshold_percent = 0.9 }
  threshold_rules { threshold_percent = 1.0 }

  depends_on = [google_project_service.apis]
}
