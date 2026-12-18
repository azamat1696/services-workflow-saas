CREATE DATABASE IF NOT EXISTS serviceflow_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS serviceflow_shadow CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
GRANT ALL PRIVILEGES ON serviceflow_test.* TO 'serviceflow'@'%';
GRANT ALL PRIVILEGES ON serviceflow_shadow.* TO 'serviceflow'@'%';
FLUSH PRIVILEGES;
