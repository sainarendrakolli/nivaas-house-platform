from django.db import models

from apps.common.models import BaseModel


class BuildStep(models.Model):
    """A row in the customer's Build sidebar. Admins rename, hide or reorder without a deploy."""

    code = models.SlugField(unique=True, help_text="overview, lands, budget, design, developers, interiors, paints, materials, workers")
    label = models.CharField(max_length=40)
    enabled = models.BooleanField(default=True)
    soon = models.BooleanField(default=False, help_text="Show a 'Soon' badge")
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["sort_order"]

    def __str__(self):
        return self.label


class MaterialPrice(BaseModel):
    """Price of one material on a date, city-wide (no locality) or for one locality. Latest row wins."""

    class Material(models.TextChoices):
        CEMENT = "cement", "Cement (OPC 53)"
        STEEL = "steel", "TMT steel Fe550"
        SAND = "sand", "Sand (M-sand)"
        AGGREGATE = "aggregate", "Aggregate 20 mm"
        BRICKS = "bricks", "Red bricks"
        LABOUR_ECONOMY = "labour_economy", "Labour, economy (per sq ft)"
        LABOUR_STANDARD = "labour_standard", "Labour, standard (per sq ft)"
        LABOUR_PREMIUM = "labour_premium", "Labour, premium (per sq ft)"

    UNITS = {"cement": "bag", "steel": "kg", "sand": "cft", "aggregate": "cft", "bricks": "piece"}

    material = models.CharField(max_length=20, choices=Material.choices)
    locality = models.ForeignKey("geo.Locality", null=True, blank=True, on_delete=models.CASCADE, related_name="+", help_text="Empty = whole city")
    price = models.DecimalField(max_digits=10, decimal_places=2)
    effective_date = models.DateField()
    source = models.CharField(max_length=20, default="admin")

    class Meta:
        ordering = ["material", "-effective_date", "-created_at"]
        indexes = [models.Index(fields=["material", "locality", "-effective_date"], name="build_mater_materia_idx")]

    def __str__(self):
        return f"{self.get_material_display()} ₹{self.price} ({self.locality or 'city'}, {self.effective_date})"

    @property
    def unit(self):
        return self.UNITS.get(self.material, "sq ft")
