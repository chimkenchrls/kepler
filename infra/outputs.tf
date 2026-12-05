output "orbi_url" {
  value = google_cloud_run_v2_service.orbi.uri
}

output "image_repo" {
  value = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.kepler.repository_id}"
}
