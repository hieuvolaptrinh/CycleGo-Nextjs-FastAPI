import os
from logging.config import fileConfig

from alembic import context
from sqlalchemy import engine_from_config, pool
from sqlmodel import SQLModel

from app.core.config import configs
from app.model import shop  # noqa: F401 -- register the CycleGo tables in SQLModel.metadata
from app.model import ai as ai_model  # noqa: F401
from app.model import rag as rag_model  # noqa: F401

cmd_kwargs = context.get_x_argument(as_dictionary=True)
if "ENV" in cmd_kwargs:
    os.environ["ENV"] = cmd_kwargs["ENV"]
    ENV = cmd_kwargs["ENV"]
else:
    ENV = "test"

# this is the Alembic Config object, which provides
# access to the values within the .ini file in use.
config = context.config
if not config.get_main_option("sqlalchemy.url"):
    config.set_main_option("sqlalchemy.url", configs.DATABASE_URI)

# Interpret the config file for Python logging.
# This line sets up loggers basically.
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# add your model's MetaData object here
# for 'autogenerate' support
# from myapp import mymodel
# target_metadata = mymodel.Base.metadata
target_metadata = SQLModel.metadata

LEGACY_TABLES = {
    "client",
    "invoice",
    "invoice_item",
    "payment_history",
    "post",
    "post_tag",
    "sent_history",
    "tag",
    "template_invoice",
    "upcoming_payment",
}


def include_object(obj, name, type_, reflected, compare_to):
    # Retired modules no longer declare these tables. Preserve their data.
    return not (
        type_ == "table" and reflected and compare_to is None and name in LEGACY_TABLES
    )


# other values from the config, defined by the needs of env.py,
# can be acquired:
# my_important_option = config.get_main_option("my_important_option")
# ... etc.


# code doesn't reach here
# def run_migrations_offline():
# """Run migrations in 'offline' mode.
#
# This configures the context with just a URL
# and not an Engine, though an Engine is acceptable
# here as well.  By skipping the Engine creation
# we don't even need a DBAPI to be available.
#
# Calls to context.execute() here emit the given string to the
# script output.
#
# """
# url = config.get_main_option("sqlalchemy.url")
# context.configure(
#     url=url,
#     target_metadata=target_metadata,
#     literal_binds=True,
#     include_schemas=True,
#     dialect_opts={"paramstyle": "named"},
#     include_name=include_name,
# )
#
# with context.begin_transaction():
#     context.run_migrations()


def run_migrations_online():
    """Run migrations in 'online' mode.

    In this scenario we need to create an Engine
    and associate a connection with the context.

    """

    db_config = config.get_section(config.config_ini_section)
    connectable = engine_from_config(
        db_config,
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            include_schemas=True,
            include_object=include_object,
            dialect_opts={"paramstyle": "named"},
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    context.configure(
        url=config.get_main_option("sqlalchemy.url"),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        include_object=include_object,
    )
    with context.begin_transaction():
        context.run_migrations()
else:
    run_migrations_online()
