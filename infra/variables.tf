variable "project_id" {
  type    = string
  default = "kepler-app-5658"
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
  default     = 5
  description = "Monthly budget, in the billing account's currency. The account bills in USD, so 5 USD is about the 300 PHP the user chose."
}

variable "budget_currency" {
  type    = string
  default = "USD" # must match the billing account's currency
}
