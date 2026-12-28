-- Expand canonical unit types for client contracts.
ALTER TABLE hr.client_contracts DROP CONSTRAINT client_contracts_unit_type_check;
ALTER TABLE hr.client_contracts ADD CONSTRAINT client_contracts_unit_type_check CHECK (unit_type IS NULL OR unit_type IN ('فيلا', 'شقة', 'دور', 'عمارة', 'مكتب', 'دوبلكس', 'تاون هاوس', 'برج', 'استراحة', 'عيادة', 'مقهى', 'محل تجاري', 'مسطح', 'متعدد الأنواع', 'أخرى'));
