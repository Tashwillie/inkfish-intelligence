# T-110. NFR-6 / NFR-7. DECISION-17 for the backup account.
# This stack is not applied from the build. Secrets stay in Secrets Manager, not in git.
# Blue/green is CodeDeploy on the API service. A second target group receives the new tasks
# before traffic moves.

resource "aws_secretsmanager_secret" "app" {
  name        = "inkfish/${var.account}/app"
  description = "Application secrets for this account. Put values in the console, not in Terraform."
}

resource "aws_ecs_cluster" "app" {
  name = "inkfish-${var.account}"
}

resource "aws_ecs_task_definition" "api" {
  family                   = "inkfish-api-${var.account}"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = "512"
  memory                   = "1024"

  container_definitions = jsonencode([
    {
      name      = "api"
      image     = var.image
      essential = true
      secrets = [
        { name = "DATABASE_URL", valueFrom = aws_secretsmanager_secret.app.arn }
      ]
      logConfiguration = {
        logDriver = "awslogs"
        options = {
          awslogs-region = "eu-west-2"
        }
      }
    }
  ])
}

resource "aws_ecs_service" "api" {
  name            = "inkfish-api-${var.account}"
  cluster         = aws_ecs_cluster.app.id
  task_definition = aws_ecs_task_definition.api.arn
  desired_count   = var.account == "production" ? 2 : 1
  launch_type     = "FARGATE"

  deployment_controller {
    type = "CODE_DEPLOY"
  }
}
