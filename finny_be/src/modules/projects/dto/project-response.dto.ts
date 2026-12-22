import {
  ECatalogStatus,
  EExpenseItemStatus,
  EExpenseNature,
  EProjectStatus,
  EProjectSubItemStatus,
  IProject,
  IProjectCostItem,
  IProjectCostType,
  IProjectCustomer,
  IProjectDetail,
  IProjectFormOptions,
  IProjectManager,
  IProjectSubItem,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';

class ProjectCustomerResponseDto implements IProjectCustomer {
  @ApiProperty() id!: string;
  @ApiProperty() code!: string;
  @ApiProperty() name!: string;
}

class ProjectManagerResponseDto implements IProjectManager {
  @ApiProperty() id!: string;
  @ApiProperty() fullName!: string;
  @ApiProperty({ description: 'Locked, or no longer working at the company' })
  isResigned!: boolean;
}

export class ProjectResponseDto implements IProject {
  @ApiProperty() id!: string;
  @ApiProperty() code!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ type: ProjectCustomerResponseDto, nullable: true })
  customer!: IProjectCustomer | null;

  @ApiProperty({ type: ProjectManagerResponseDto, nullable: true })
  manager!: IProjectManager | null;

  @ApiProperty({ type: String, format: 'date', nullable: true }) startDate!: string | null;
  @ApiProperty({ type: String, format: 'date', nullable: true }) endDate!: string | null;
  @ApiProperty({ enum: EProjectStatus }) status!: EProjectStatus;
  @ApiProperty() isUsed!: boolean;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
}

class ProjectCostTypeResponseDto implements IProjectCostType {
  @ApiProperty() id!: string;
  @ApiProperty() code!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ enum: EExpenseItemStatus }) status!: EExpenseItemStatus;
  @ApiProperty() isDeductible!: boolean;
  @ApiProperty({ type: String, nullable: true }) deductionCondition!: string | null;
  @ApiProperty({ type: [String] }) requiredDocuments!: string[];
}

export class ProjectSubItemResponseDto implements IProjectSubItem {
  @ApiProperty() id!: string;
  @ApiProperty() code!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ type: ProjectCostTypeResponseDto }) costType!: IProjectCostType;
  @ApiProperty({ enum: ECatalogStatus }) status!: EProjectSubItemStatus;
  @ApiProperty() isUsed!: boolean;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
}

export class ProjectDetailResponseDto extends ProjectResponseDto implements IProjectDetail {
  @ApiProperty({ type: [ProjectSubItemResponseDto] }) subItems!: IProjectSubItem[];
}

class ProjectAccountResponseDto {
  @ApiProperty() code!: string;
  @ApiProperty() name!: string;
}

class ProjectCostItemResponseDto implements IProjectCostItem {
  @ApiProperty() code!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ enum: EExpenseNature }) nature!: EExpenseNature;
  @ApiProperty({ type: ProjectAccountResponseDto, nullable: true })
  suggestedAccount!: { code: string; name: string } | null;
}

export class ProjectFormOptionsResponseDto implements IProjectFormOptions {
  @ApiProperty({ type: [ProjectCustomerResponseDto] }) customers!: IProjectCustomer[];
  @ApiProperty({ type: [ProjectManagerResponseDto] }) managers!: IProjectManager[];
  @ApiProperty({ type: [ProjectCostTypeResponseDto] }) costTypes!: IProjectCostType[];
  @ApiProperty({ type: ProjectCostItemResponseDto }) projectCost!: IProjectCostItem;
}
