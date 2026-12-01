variable "region" {
  type        = string
  description = "AWS region. UK only."
  default     = "eu-west-2"

  validation {
    condition     = var.region == "eu-west-2"
    error_message = "Inkfish Intelligence stays in eu-west-2."
  }
}

variable "account" {
  type        = string
  description = "Which account this stack is for."

  validation {
    condition     = contains(["dev", "staging", "production", "backup"], var.account)
    error_message = "Use dev, staging, production or backup."
  }
}

variable "image" {
  type        = string
  description = "Container image already stored in eu-west-2. Do not pull from outside the UK."
}
