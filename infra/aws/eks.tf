# ==========================================
# 1. EKS CLUSTER IAM ROLE
# ==========================================
resource "aws_iam_role" "eks_cluster" {
  name = "stock-eks-cluster-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action = "sts:AssumeRole"
      Effect = "Allow"
      Principal = {
        Service = "eks.amazonaws.com"
      }
    }]
  })
}

resource "aws_iam_role_policy_attachment" "eks_cluster_policy" {
  policy_arn = "arn:aws:iam::aws:policy/AmazonEKSClusterPolicy"
  role       = aws_iam_role.eks_cluster.name
}


# ==========================================
# 2. EKS WORKER NODE IAM ROLE
# ==========================================
resource "aws_iam_role" "eks_nodes" {
  name = "stock-eks-node-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action = "sts:AssumeRole"
      Effect = "Allow"
      Principal = {
        Service = "ec2.amazonaws.com"
      }
    }]
  })
}

resource "aws_iam_role_policy_attachment" "eks_worker_node_policy" {
  policy_arn = "arn:aws:iam::aws:policy/AmazonEKSWorkerNodePolicy"
  role       = aws_iam_role.eks_nodes.name
}

resource "aws_iam_role_policy_attachment" "eks_cni_policy" {
  policy_arn = "arn:aws:iam::aws:policy/AmazonEKS_CNI_Policy"
  role       = aws_iam_role.eks_nodes.name
}

resource "aws_iam_role_policy_attachment" "eks_container_registry" {
  policy_arn = "arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryReadOnly"
  role       = aws_iam_role.eks_nodes.name
}


# ==========================================
# 3. THE EKS CLUSTER
# ==========================================
resource "aws_eks_cluster" "stock" {
  name     = "stock-cluster"
  role_arn = aws_iam_role.eks_cluster.arn

  vpc_config {
    subnet_ids = [ 
    aws_subnet.stock_public.id, # Utilizing your existing public subnet
    aws_subnet.stock_public_b.id,
    aws_subnet.stock_public_c.id
   ]
    endpoint_public_access = true
  }

  depends_on = [
    aws_iam_role_policy_attachment.eks_cluster_policy
  ]
}


# ==========================================
# 4. EKS MANAGED NODE GROUP (Worker Nodes)
# ==========================================
resource "aws_eks_node_group" "stock_nodes" {
  cluster_name    = aws_eks_cluster.stock.name
  node_group_name = "stock-node-group"
  node_role_arn   = aws_iam_role.eks_nodes.arn
  subnet_ids = [
    aws_subnet.stock_public.id,
    aws_subnet.stock_public_b.id,
    aws_subnet.stock_public_c.id
   ]

  scaling_config {
  desired_size = var.node_desired_size
  max_size     = 2
  min_size     = 0
}

  instance_types = ["t3.medium"]

  depends_on = [
    aws_iam_role_policy_attachment.eks_worker_node_policy,
    aws_iam_role_policy_attachment.eks_cni_policy,
    aws_iam_role_policy_attachment.eks_container_registry,
  ]
}


  variable "node_desired_size" {
  type    = number
  default = 0
} 
