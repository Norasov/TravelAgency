using AutoMapper;
using TravelAgency.Application.Features.Tours;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Application.Mapping;

public class TourProfile : Profile
{
    public TourProfile()
    {
        // Параметры проекции (ProjectTo(..., new { en, tg, home })): язык ответа и домашняя страна.
        // Выбор локализованного текста идёт в SQL, до чтения данных.
        var en = false;
        var tg = false;
        var home = string.Empty;

        CreateMap<CreateTourDto, Tour>(MemberList.Source)
            .ForMember(d => d.BasePriceCurrency, o => o.MapFrom(s => s.BasePriceCurrency.ToUpperInvariant()))
            .ForSourceMember(s => s.BasePriceCurrency, o => o.DoNotValidate())
            .ForSourceMember(s => s.PhotoUrls, o => o.DoNotValidate());
        CreateMap<UpdateTourDto, Tour>(MemberList.Source)
            .ForMember(d => d.BasePriceCurrency, o => o.MapFrom(s => s.BasePriceCurrency.ToUpperInvariant()))
            .ForSourceMember(s => s.BasePriceCurrency, o => o.DoNotValidate())
            .ForSourceMember(s => s.PhotoUrls, o => o.DoNotValidate());
        CreateMap<Tour, TourDto>()
            .ForMember(d => d.Photos, o => o.Ignore())
            .ForMember(d => d.AltitudeMeters, o => o.MapFrom(s => s.Destination!.AltitudeMeters))
            .ForMember(d => d.Title, o => o.MapFrom(s => tg && s.TitleTg != null ? s.TitleTg : en && s.TitleEn != null ? s.TitleEn : s.Title))
            .ForMember(d => d.Description, o => o.MapFrom(s => tg && s.DescriptionTg != null ? s.DescriptionTg : en && s.DescriptionEn != null ? s.DescriptionEn : s.Description))
            .ForMember(d => d.Included, o => o.MapFrom(s => tg && s.IncludedTg != null ? s.IncludedTg : en && s.IncludedEn != null ? s.IncludedEn : s.Included))
            .ForMember(d => d.DestinationName, o => o.MapFrom(s =>
                tg && s.Destination!.NameTg != null ? s.Destination.NameTg : en && s.Destination!.NameEn != null ? s.Destination.NameEn : s.Destination!.Name))
            .ForMember(d => d.CountryName, o => o.MapFrom(s =>
                tg && s.Destination!.Country!.NameTg != null ? s.Destination.Country.NameTg : en && s.Destination!.Country!.NameEn != null ? s.Destination.Country.NameEn : s.Destination!.Country!.Name))
            .ForMember(d => d.HotelName, o => o.MapFrom(s =>
                s.Hotel == null ? null : tg && s.Hotel.NameTg != null ? s.Hotel.NameTg : en && s.Hotel.NameEn != null ? s.Hotel.NameEn : s.Hotel.Name))
            .ForMember(d => d.HotelStars, o => o.MapFrom(s => s.Hotel != null ? (int?)s.Hotel.Stars : null))
            .ForMember(d => d.PartnerName, o => o.MapFrom(s => s.Partner != null ? s.Partner.CompanyName : null))
            .ForMember(d => d.IsDomestic, o => o.MapFrom(s => s.Destination!.Country!.Name == home))
            .ForMember(d => d.PriceFrom, o => o.Ignore())
            .ForMember(d => d.ApproxPrices, o => o.Ignore())
            .ForMember(d => d.NearestDepartures, o => o.Ignore());
    }
}
