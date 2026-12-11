import {
  DEPARTMENT_CODE_MAX_LENGTH,
  DEPARTMENT_NAME_MAX_LENGTH,
  ICreateDepartmentInput,
} from '@finny/shared';
import { NullableIdField, RequiredTextField } from '../../../common/dto/form-fields';

/**
 * FIN-01 Bảng 4.7. The company is always the working company (QT-17 a): a body that names one is
 * refused. Required fields, the parent and the head are answered by the service, all at once.
 */
export class CreateDepartmentDto implements ICreateDepartmentInput {
  @RequiredTextField(DEPARTMENT_CODE_MAX_LENGTH)
  code!: string;

  @RequiredTextField(DEPARTMENT_NAME_MAX_LENGTH)
  name!: string;

  @NullableIdField('An active department of the working company; `null` for the top level')
  parentId!: string | null;

  @NullableIdField('The working employee record of the head at the working company')
  headEmployeeId!: string | null;
}
