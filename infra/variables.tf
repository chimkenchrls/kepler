variable "project_id" {
  type    = string
  default = "kepler-app"
}

variable "region" {
  type    = string
  default = "asia-southeast1"
}

variable "billing_account" {
  type        = string
  description = "Billing account ID. Set TF_VAR_billing_account or a git-ignored terraform.tfvars."
}

variable "image" {
  type        = string
  description = "Full container image path with tag. scripts/deploy.sh passes it."
}

variable "budget_amount" {
  type        = number
  default     = 300
  description = "Monthly budget. 300 means 300 PHP if the billing account is in PHP; otherwise use the equivalent in its currency."
}

variable "budget_currency" {
  type    = string
  default = "PHP"
}
