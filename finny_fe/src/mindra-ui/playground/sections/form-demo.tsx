import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  Select,
  SelectOption,
  Skeleton,
} from '../../components';
import styles from './sections.module.css';

export const FormDemo = () => (
  <div className={styles.demoColumns}>
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor="demo-default">Default</FieldLabel>
        <Input id="demo-default" placeholder="Nhập giá trị…" />
      </Field>
      <Field>
        <FieldLabel htmlFor="demo-error">Error</FieldLabel>
        <Input aria-invalid="true" defaultValue="abc" id="demo-error" />
        <FieldError>Giá trị không hợp lệ</FieldError>
      </Field>
      <Field>
        <FieldLabel htmlFor="demo-disabled">Disabled</FieldLabel>
        <Input disabled defaultValue="Không sửa được" id="demo-disabled" />
      </Field>
      <Field>
        <FieldLabel htmlFor="demo-select">Select</FieldLabel>
        <Select defaultValue="draft" id="demo-select">
          <SelectOption value="draft">Chưa ghi sổ</SelectOption>
          <SelectOption value="posted">Đã ghi sổ</SelectOption>
        </Select>
      </Field>
    </FieldGroup>
    <div className={styles.demoGrid}>
      <Card>
        <CardHeader>
          <CardTitle>Tiêu đề</CardTitle>
          <CardDescription>Mô tả ngắn</CardDescription>
        </CardHeader>
        <CardContent>Nội dung thẻ</CardContent>
      </Card>
      <Skeleton className={styles.demoSkeleton} />
    </div>
  </div>
);
