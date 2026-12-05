terraform {
  required_version = ">= 1.5"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 7.0"
    }
  }
}

provider "google" {
  project = var.project_id
  region  = var.region

  # Billing Budgets with user credentials needs the quota billed to the project.
  user_project_override = true
  billing_project       = var.project_id
}
