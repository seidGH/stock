export type ServiceStatus = 'healthy' | 'degraded' | 'offline' | 'unknown';

export type TargetEnvironment = 'local-wsl' | 'ec2-stock' | 'eks-eu-north-1';

export type StockSeverity = 'ok' | 'low' | 'out';

export interface ServiceEndpoint {
  id: string;
  name: string;
  environment: TargetEnvironment;
  status: ServiceStatus;
  apiPath: string; // e.g. '/api/stock', '/api/health'
  latencyMs?: number;
  updatedAt?: string;
}

export interface SparePartItem {
  id: string;
  model: string; // e.g. 'Samsung A26 5G', 'Samsung M16 5G'
  category: string; // e.g. 'Back Cover', 'OCA Glass', 'Battery', 'Flex Cable'
  color?: string;
  quantity: number;
  reorderThreshold: number;
  unitPrice?: number;
  severity: StockSeverity;
}

export interface ClusterSummary {
  clusterName: string; // 'stock-cluster'
  region: string; // 'eu-north-1'
  vpcId?: string; // 'vpc-0ec42b156a489a725'
  elasticIp?: string; // '16.170.20.174'
  services: ServiceEndpoint[];
}

export interface ApiErrorResponse {
  error: string;
  code?: string;
  details?: string;
}

