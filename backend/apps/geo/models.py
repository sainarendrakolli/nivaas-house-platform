from django.contrib.gis.db import models

from apps.common.models import BaseModel


class City(BaseModel):
    name = models.CharField(max_length=80)
    slug = models.SlugField(unique=True)
    state = models.CharField(max_length=80)
    centre = models.PointField(geography=True)
    is_live = models.BooleanField(default=False)

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "cities"

    def __str__(self):
        return self.name


class Locality(BaseModel):
    city = models.ForeignKey(City, on_delete=models.CASCADE, related_name="localities")
    name = models.CharField(max_length=120)
    slug = models.SlugField()
    centre = models.PointField(geography=True)
    boundary = models.MultiPolygonField(geography=True, null=True, blank=True)
    pincode = models.CharField(max_length=6, blank=True)

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "localities"
        constraints = [models.UniqueConstraint(fields=["city", "slug"], name="uniq_city_locality_slug")]

    def __str__(self):
        return f"{self.name}, {self.city.name}"
