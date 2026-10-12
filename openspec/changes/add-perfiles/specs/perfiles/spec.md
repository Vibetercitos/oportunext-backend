# Spec Delta

## Purpose

Guardar y mantener el perfil estructurado del voluntario (habilidades, disponibilidad, ubicación, CV) que el resto del sistema usa para habilitar la postulación y para la búsqueda por ubicación.

## ADDED Requirements

### Requirement: Completar el perfil del voluntario
El sistema SHALL permitir que un usuario con rol `voluntario` guarde en su perfil: habilidades, intereses, experiencia, disponibilidad horaria, modalidad preferida y ubicación aproximada (departamento, provincia, distrito).

#### Scenario: Guardar datos del perfil
- **WHEN** un voluntario envía sus datos de perfil con ubicación, disponibilidad y modalidad
- **THEN** el sistema los guarda asociados a su cuenta

### Requirement: Subir CV en PDF (opcional)
El sistema SHALL permitir que el voluntario suba un CV en formato PDF, y SHALL permitir operar sin él.

#### Scenario: Subir CV
- **WHEN** el voluntario sube un archivo PDF como CV
- **THEN** el sistema lo guarda asociado a su perfil

#### Scenario: Formato no soportado
- **WHEN** el voluntario intenta subir un archivo que no es PDF
- **THEN** el sistema rechaza la subida

### Requirement: Perfil completo como condición para postular
El sistema SHALL considerar el perfil completo cuando tiene ubicación aproximada, disponibilidad horaria y modalidad preferida. Habilidades, intereses, experiencia y CV son opcionales y no afectan si el perfil está completo.

#### Scenario: Perfil completo
- **WHEN** el voluntario guardó ubicación, disponibilidad y modalidad
- **THEN** el sistema marca su perfil como completo, con o sin CV ni habilidades cargadas

#### Scenario: Perfil incompleto
- **WHEN** al voluntario le falta ubicación, disponibilidad o modalidad
- **THEN** el sistema marca su perfil como incompleto

### Requirement: Editar el perfil
El sistema SHALL permitir que el voluntario edite cualquier dato de su perfil, incluido reemplazar el CV, después de haberlo creado.

#### Scenario: Editar un campo del perfil
- **WHEN** el voluntario actualiza un dato ya guardado de su perfil
- **THEN** el sistema guarda el nuevo valor y lo refleja de inmediato

### Requirement: El perfil pertenece solo al voluntario que lo creó
El sistema SHALL permitir que un voluntario solo pueda ver y editar su propio perfil.

#### Scenario: Acceso al perfil propio
- **WHEN** un voluntario pide o edita su propio perfil
- **THEN** el sistema lo permite

#### Scenario: Acceso al perfil de otro voluntario
- **WHEN** un voluntario intenta ver o editar el perfil de otro voluntario
- **THEN** el sistema deniega el acceso
