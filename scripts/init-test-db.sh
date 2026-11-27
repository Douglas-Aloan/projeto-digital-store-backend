#!/bin/bash
set -eu
# Banco separado para os testes; os testes nunca limpam o banco da aplicação.
mysql -uroot -p"$MYSQL_ROOT_PASSWORD" <<SQL
CREATE DATABASE IF NOT EXISTS digital_store_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
GRANT ALL PRIVILEGES ON digital_store_test.* TO '$MYSQL_USER'@'%';
SQL
